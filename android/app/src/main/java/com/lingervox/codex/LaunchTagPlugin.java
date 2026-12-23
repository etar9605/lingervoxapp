package com.lingervox.codex;

import android.content.Intent;
import android.nfc.NdefMessage;
import android.nfc.NdefRecord;
import android.nfc.NfcAdapter;
import android.nfc.Tag;
import android.os.Parcelable;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Thẻ ký danh đã mở app (intent NDEF_DISCOVERED hoặc VIEW). Plugin NFC chỉ bắt thẻ sau khi app chạy,
 * nên thẻ dùng để mở app bị mất; plugin này giữ lại để JS lấy một lần qua take().
 */
@CapacitorPlugin(name = "LaunchTag")
public class LaunchTagPlugin extends Plugin {

    private static JSObject pending;

    static void capture(Intent intent) {
        JSObject tag = fromIntent(intent);
        if (tag != null) pending = tag;
    }

    @PluginMethod
    public void take(PluginCall call) {
        JSObject result = new JSObject();
        result.put("tag", pending);
        pending = null;
        call.resolve(result);
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        JSObject tag = fromIntent(intent);
        if (tag != null) notifyListeners("tag", tag);
    }

    private static JSObject fromIntent(Intent intent) {
        // Không xét action: thẻ có link tới bằng NDEF_DISCOVERED hoặc VIEW (Android 16+)
        if (intent == null) return null;
        Parcelable[] raw = intent.getParcelableArrayExtra(NfcAdapter.EXTRA_NDEF_MESSAGES);
        if (raw == null || raw.length == 0) return null;
        JSArray records = new JSArray();
        for (NdefRecord r : ((NdefMessage) raw[0]).getRecords()) {
            JSObject rec = new JSObject();
            rec.put("tnf", r.getTnf());
            rec.put("type", bytes(r.getType()));
            rec.put("id", bytes(r.getId()));
            rec.put("payload", bytes(r.getPayload()));
            records.put(rec);
        }
        byte[] id = intent.getByteArrayExtra(NfcAdapter.EXTRA_ID);
        if (id == null) {
            Tag t = intent.getParcelableExtra(NfcAdapter.EXTRA_TAG);
            if (t != null) id = t.getId();
        }
        JSObject tag = new JSObject();
        tag.put("id", bytes(id));
        tag.put("ndefMessage", records);
        return tag;
    }

    private static JSArray bytes(byte[] b) {
        JSArray a = new JSArray();
        if (b != null) for (byte x : b) a.put(x & 0xff);
        return a;
    }
}
