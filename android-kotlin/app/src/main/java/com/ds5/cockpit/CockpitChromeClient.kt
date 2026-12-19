package com.ds5.cockpit

import android.view.View
import android.view.ViewGroup
import android.webkit.GeolocationPermissions
import android.webkit.WebChromeClient

class CockpitChromeClient(
    private val hasLocationPermission: () -> Boolean,
    private val onRequestLocationPermission: () -> Unit,
    private val fullscreenContainer: () -> ViewGroup?
) : WebChromeClient() {

    private var customView: View? = null
    private var customViewCallback: CustomViewCallback? = null

    override fun onGeolocationPermissionsShowPrompt(
        origin: String?,
        callback: GeolocationPermissions.Callback?
    ) {
        if (hasLocationPermission()) {
            callback?.invoke(origin, true, true)
        } else {
            onRequestLocationPermission()
            callback?.invoke(origin, false, false)
        }
    }

    override fun onShowCustomView(view: View?, callback: CustomViewCallback?) {
        val container = fullscreenContainer() ?: return
        if (customView != null) {
            callback?.onCustomViewHidden()
            return
        }
        customView = view
        customViewCallback = callback
        container.addView(
            view,
            ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        )
        container.visibility = View.VISIBLE
    }

    override fun onHideCustomView() {
        val container = fullscreenContainer()
        customView?.let { container?.removeView(it) }
        customView = null
        container?.visibility = View.GONE
        customViewCallback?.onCustomViewHidden()
        customViewCallback = null
    }
}
