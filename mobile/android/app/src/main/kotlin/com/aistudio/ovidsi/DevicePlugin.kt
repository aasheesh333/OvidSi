package com.aistudio.ovidsi

import android.os.Build
import android.view.View
import io.flutter.embedding.engine.plugins.FlutterPlugin
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel
import io.flutter.plugins.webviewflutter.WebViewFlutterAndroidExternalApi

/**
 * Some graphics chips crash while a web page is on the screen (flutter/flutter#198882). Dart asks which chip this
 * is and, when config/app names it, has that page drawn in software. The Dart side is lib/data/device.dart.
 */
class DevicePlugin : FlutterPlugin, MethodChannel.MethodCallHandler {
    private var channel: MethodChannel? = null
    private var binding: FlutterPlugin.FlutterPluginBinding? = null

    override fun onAttachedToEngine(binding: FlutterPlugin.FlutterPluginBinding) {
        this.binding = binding
        channel = MethodChannel(binding.binaryMessenger, "ovidsi/device").also { it.setMethodCallHandler(this) }
    }

    override fun onDetachedFromEngine(binding: FlutterPlugin.FlutterPluginBinding) {
        channel?.setMethodCallHandler(null)
        channel = null
        this.binding = null
    }

    override fun onMethodCall(call: MethodCall, result: MethodChannel.Result) {
        when (call.method) {
            "hardware" -> result.success(hardware())
            "drawInSoftware" -> result.success(drawInSoftware(call.arguments))
            else -> result.notImplemented()
        }
    }

    private fun hardware(): String =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && Build.SOC_MODEL != Build.UNKNOWN) {
            Build.SOC_MODEL
        } else {
            Build.HARDWARE
        }

    private fun drawInSoftware(webViewId: Any?): Boolean {
        val id = (webViewId as? Number)?.toLong() ?: return false
        val webView = binding?.let { WebViewFlutterAndroidExternalApi.getWebView(it, id) } ?: return false
        webView.setLayerType(View.LAYER_TYPE_SOFTWARE, null)
        return true
    }
}
