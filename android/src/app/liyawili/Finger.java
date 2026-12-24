package app.liyawili;

import android.annotation.TargetApi;
import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.hardware.biometrics.BiometricManager;
import android.hardware.biometrics.BiometricPrompt;
import android.os.Build;
import android.os.CancellationSignal;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.security.GeneralSecurityException;
import java.security.Key;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Fingerprint unlock. The vault's key is stored encrypted under a key that the phone's keystore holds and lets
 * nobody use, this app included, without a fingerprint each time. A newly added fingerprint makes it useless.
 */
@TargetApi(28)
class Finger {
    interface Done { void with(boolean ok, String key); }
    private static final String STORE = "AndroidKeyStore", ALIAS = "finger", PREFS = "finger";

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    static boolean ready(Context c) {
        if (Build.VERSION.SDK_INT < 28) return false;
        if (Build.VERSION.SDK_INT < 29) return c.getPackageManager().hasSystemFeature(PackageManager.FEATURE_FINGERPRINT);
        BiometricManager m = c.getSystemService(BiometricManager.class);
        if (m == null) return false;
        return (Build.VERSION.SDK_INT >= 30 ? m.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG) : m.canAuthenticate()) == BiometricManager.BIOMETRIC_SUCCESS;
    }

    static boolean on(Context c) { return Build.VERSION.SDK_INT >= 28 && prefs(c).contains("key"); }

    static void drop(Context c) {
        prefs(c).edit().clear().apply();
        try { KeyStore s = KeyStore.getInstance(STORE); s.load(null); s.deleteEntry(ALIAS); } catch (Exception e) { /* there was none */ }
    }

    /** save: seals the key given. open: gives back the key sealed earlier. */
    static void ask(Activity a, boolean save, String key, String title, String cancel, Done done) {
        final Cipher cipher;
        try {
            cipher = Cipher.getInstance("AES/GCM/NoPadding");
            if (save) {
                KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, STORE);
                g.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT).setKeySize(256)
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .setUserAuthenticationRequired(true).setInvalidatedByBiometricEnrollment(true).build());
                cipher.init(Cipher.ENCRYPT_MODE, g.generateKey());
            } else {
                KeyStore s = KeyStore.getInstance(STORE);
                s.load(null);
                Key k = s.getKey(ALIAS, null);
                if (k == null) throw new GeneralSecurityException("no key");
                cipher.init(Cipher.DECRYPT_MODE, k, new GCMParameterSpec(128, Base64.decode(prefs(a).getString("iv", ""), Base64.NO_WRAP)));
            }
        } catch (Exception e) {          // no fingerprint on the phone, or a new one was added since: the password still opens
            drop(a);
            done.with(false, "");
            return;
        }
        BiometricPrompt.Builder b = new BiometricPrompt.Builder(a).setTitle(title).setNegativeButton(cancel, a.getMainExecutor(), (d, w) -> done.with(false, ""));
        if (Build.VERSION.SDK_INT >= 30) b.setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG);
        b.build().authenticate(new BiometricPrompt.CryptoObject(cipher), new CancellationSignal(), a.getMainExecutor(), new BiometricPrompt.AuthenticationCallback() {
            @Override public void onAuthenticationError(int code, CharSequence why) { done.with(false, ""); }
            @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r) {
                try {
                    Cipher c = r.getCryptoObject().getCipher();
                    if (save) {
                        byte[] sealed = c.doFinal(Base64.decode(key, Base64.NO_WRAP));
                        prefs(a).edit().putString("iv", Base64.encodeToString(c.getIV(), Base64.NO_WRAP)).putString("key", Base64.encodeToString(sealed, Base64.NO_WRAP)).apply();
                        done.with(true, "");
                    } else done.with(true, Base64.encodeToString(c.doFinal(Base64.decode(prefs(a).getString("key", ""), Base64.NO_WRAP)), Base64.NO_WRAP));
                } catch (Exception e) { drop(a); done.with(false, ""); }
            }
        });
    }
}
