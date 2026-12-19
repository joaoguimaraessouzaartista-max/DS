# Keep WebView JS/asset interfaces intact
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
