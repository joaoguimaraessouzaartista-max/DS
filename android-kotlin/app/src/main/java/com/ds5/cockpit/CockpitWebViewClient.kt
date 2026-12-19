package com.ds5.cockpit

import android.content.Context
import android.content.Intent
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import java.io.FilterInputStream
import java.io.IOException
import java.io.InputStream
import java.util.Locale

class CockpitWebViewClient(
    private val context: Context,
    private val assetHost: String = ASSET_HOST,
    private val assetBaseDir: String = "www"
) : WebViewClient() {

    companion object {
        const val ASSET_HOST = "appassets.androidplatform.net"
        const val LOCAL_ENTRY_URL = "https://$ASSET_HOST/index.html"
    }

    override fun shouldInterceptRequest(
        view: WebView,
        request: WebResourceRequest
    ): WebResourceResponse? {
        val uri = request.url ?: return null
        if (uri.scheme != "https" || uri.host != assetHost) {
            return super.shouldInterceptRequest(view, request)
        }

        val rawPath = uri.path.orEmpty().trimStart('/').ifEmpty { "index.html" }
        val normalizedPath = if (rawPath.endsWith("/")) "${rawPath}index.html" else rawPath
        val assetPath = "$assetBaseDir/$normalizedPath"

        return serveAssetWithRangeSupport(assetPath, request.requestHeaders)
            ?: if (!normalizedPath.contains('.')) {
                serveAssetWithRangeSupport("$assetBaseDir/index.html", request.requestHeaders)
            } else {
                WebResourceResponse(
                    "text/plain",
                    "UTF-8",
                    404,
                    "Not Found",
                    emptyMap(),
                    null
                )
            }
    }

    override fun shouldOverrideUrlLoading(
        view: WebView,
        request: WebResourceRequest
    ): Boolean {
        val uri = request.url ?: return false
        val scheme = uri.scheme?.lowercase(Locale.ROOT).orEmpty()
        val host = uri.host?.lowercase(Locale.ROOT).orEmpty()

        // Allow internal app asset and hosted app navigation inside WebView
        if (host == assetHost || host.endsWith(".run.app")) {
            return false
        }

        // Open external navigation apps (Google Maps, Waze, tel, mailto) natively on Android
        val isExternalApp = scheme in setOf("geo", "waze", "tel", "mailto", "intent") ||
            host.contains("google.com") && uri.path.orEmpty().startsWith("/maps") ||
            host.contains("waze.com")

        if (isExternalApp) {
            return try {
                val intent = Intent(Intent.ACTION_VIEW, uri).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                context.startActivity(intent)
                true
            } catch (_: Exception) {
                false
            }
        }

        return false
    }

    private fun serveAssetWithRangeSupport(
        assetPath: String,
        requestHeaders: Map<String, String>?
    ): WebResourceResponse? {
        val assets = context.assets
        val mimeType = guessMimeType(assetPath)
        val rangeHeader = requestHeaders?.entries
            ?.firstOrNull { it.key.equals("Range", ignoreCase = true) }
            ?.value

        return try {
            val fd = try {
                assets.openFd(assetPath)
            } catch (_: IOException) {
                null
            }

            if (fd != null && rangeHeader != null && rangeHeader.startsWith("bytes=")) {
                val totalLength = fd.length
                val spec = rangeHeader.removePrefix("bytes=").substringBefore(',')
                val startStr = spec.substringBefore('-').trim()
                val endStr = spec.substringAfter('-', "").trim()

                val start = startStr.toLongOrNull() ?: 0L
                val requestedEnd = endStr.toLongOrNull() ?: (totalLength - 1L)
                val end = requestedEnd.coerceAtMost(totalLength - 1L)

                if (start in 0..end && totalLength > 0) {
                    val contentLength = end - start + 1L
                    val rawStream = fd.createInputStream()
                    skipFully(rawStream, start)
                    val bounded = BoundedInputStream(rawStream, contentLength)
                    val headers = mapOf(
                        "Accept-Ranges" to "bytes",
                        "Content-Range" to "bytes $start-$end/$totalLength",
                        "Content-Length" to contentLength.toString(),
                        "Cache-Control" to "public, max-age=31536000"
                    )
                    return WebResourceResponse(
                        mimeType,
                        if (isTextMime(mimeType)) "UTF-8" else null,
                        206,
                        "Partial Content",
                        headers,
                        bounded
                    )
                } else {
                    fd.close()
                }
            }

            val stream: InputStream = if (fd != null) {
                val length = fd.length
                val headers = buildMap {
                    put("Accept-Ranges", "bytes")
                    put("Cache-Control", "public, max-age=31536000")
                    if (length >= 0) {
                        put("Content-Length", length.toString())
                    }
                }
                return WebResourceResponse(
                    mimeType,
                    if (isTextMime(mimeType)) "UTF-8" else null,
                    200,
                    "OK",
                    headers,
                    fd.createInputStream()
                )
            } else {
                assets.open(assetPath)
            }

            WebResourceResponse(
                mimeType,
                if (isTextMime(mimeType)) "UTF-8" else null,
                200,
                "OK",
                mapOf("Accept-Ranges" to "bytes"),
                stream
            )
        } catch (_: IOException) {
            null
        }
    }

    private fun skipFully(stream: InputStream, bytesToSkip: Long) {
        var remaining = bytesToSkip
        while (remaining > 0) {
            val skipped = stream.skip(remaining)
            if (skipped > 0) {
                remaining -= skipped
            } else {
                if (stream.read() == -1) break
                remaining -= 1
            }
        }
    }

    private fun guessMimeType(path: String): String {
        return when (path.substringAfterLast('.', "").lowercase(Locale.ROOT)) {
            "html", "htm" -> "text/html"
            "js", "mjs" -> "application/javascript"
            "css" -> "text/css"
            "json" -> "application/json"
            "webmanifest" -> "application/manifest+json"
            "svg" -> "image/svg+xml"
            "png" -> "image/png"
            "jpg", "jpeg" -> "image/jpeg"
            "webp" -> "image/webp"
            "ico" -> "image/x-icon"
            "mp4" -> "video/mp4"
            "mp3" -> "audio/mpeg"
            "wav" -> "audio/wav"
            "woff" -> "font/woff"
            "woff2" -> "font/woff2"
            else -> "application/octet-stream"
        }
    }

    private fun isTextMime(mime: String): Boolean {
        return mime.startsWith("text/") ||
            mime == "application/javascript" ||
            mime == "application/json" ||
            mime == "application/manifest+json" ||
            mime == "image/svg+xml"
    }

    private class BoundedInputStream(
        input: InputStream,
        private var remaining: Long
    ) : FilterInputStream(input) {
        override fun read(): Int {
            if (remaining <= 0) return -1
            val value = super.read()
            if (value != -1) remaining -= 1
            return value
        }

        override fun read(b: ByteArray, off: Int, len: Int): Int {
            if (remaining <= 0) return -1
            val toRead = minOf(len.toLong(), remaining).toInt()
            val count = super.read(b, off, toRead)
            if (count > 0) remaining -= count
            return count
        }
    }
}
