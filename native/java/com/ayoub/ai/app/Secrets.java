package com.ayoub.ai.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import java.security.KeyStore;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * The passwords saved for sites. Each one is encrypted with a key that lives in the Android
 * Keystore and cannot be read out of it: the phone stores ciphertext only. Nothing here is ever
 * printed, logged or written anywhere but the app's own preferences.
 */
final class Secrets {

    private static final String ALIAS = "aybo-vault";
    private static final String PREFIX = "pw:";

    private Secrets() { }

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("ayoub", Context.MODE_PRIVATE);
    }

    private static SecretKey key() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if (!ks.containsAlias(ALIAS)) {
            KeyGenerator kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
            kg.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build());
            kg.generateKey();
        }
        return (SecretKey) ks.getKey(ALIAS, null);
    }

    /** Stores one password for one site. Returns false when the phone cannot encrypt it. */
    static boolean put(Context c, String site, String password) {
        String key = PREFIX + String.valueOf(site).toLowerCase();
        if (password == null || password.length() == 0) { prefs(c).edit().remove(key).apply(); return true; }
        try {
            Cipher ci = Cipher.getInstance("AES/GCM/NoPadding");
            ci.init(Cipher.ENCRYPT_MODE, key());
            byte[] iv = ci.getIV();
            byte[] ct = ci.doFinal(password.getBytes("UTF-8"));
            byte[] all = new byte[iv.length + ct.length];
            System.arraycopy(iv, 0, all, 0, iv.length);
            System.arraycopy(ct, 0, all, iv.length, ct.length);
            prefs(c).edit().putString(key, Base64.encodeToString(all, Base64.NO_WRAP)).apply();
            return true;
        } catch (Throwable t) { return false; }
    }

    static boolean has(Context c, String site) {
        String v = prefs(c).getString(PREFIX + String.valueOf(site).toLowerCase(), "");
        return v != null && v.length() > 0;
    }

    /** The password for one site, or "" — used only to perform a login on that site. */
    static String get(Context c, String site) {
        String v = prefs(c).getString(PREFIX + String.valueOf(site).toLowerCase(), "");
        if (v == null || v.length() == 0) return "";
        try {
            byte[] all = Base64.decode(v, Base64.NO_WRAP);
            byte[] iv = new byte[12];
            System.arraycopy(all, 0, iv, 0, 12);
            Cipher ci = Cipher.getInstance("AES/GCM/NoPadding");
            ci.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, iv));
            return new String(ci.doFinal(all, 12, all.length - 12), "UTF-8");
        } catch (Throwable t) { return ""; }
    }

    static void remove(Context c, String site) {
        prefs(c).edit().remove(PREFIX + String.valueOf(site).toLowerCase()).apply();
    }
}
