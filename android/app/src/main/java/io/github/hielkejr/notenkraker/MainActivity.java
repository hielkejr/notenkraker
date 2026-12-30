package io.github.hielkejr.notenkraker;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import java.util.Arrays;

/** Toont de webapp Notenkraker. De service worker van de webapp zorgt voor gebruik zonder internet. */
public class MainActivity extends Activity {
    private static final String HOST = "hielkejr.github.io";
    private static final String PAD = "/notenkraker/";
    private static final String ADRES = "https://" + HOST + PAD;
    private static final int VRAAG_MICROFOON = 1;

    private static long laatsteHerstart;

    private final Achtergrond achtergrond = new Achtergrond();
    private WebView web;
    private PermissionRequest wachtend;

    @Override
    protected void onCreate(Bundle staat) {
        super.onCreate(staat);
        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT);    // tot de pagina er staat is de achtergrond al te zien
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.setWebViewClient(new Pagina());
        web.setWebChromeClient(new Microfoon());
        web.addJavascriptInterface(new Brug(this), "NotenkrakerApp");

        FrameLayout kader = new FrameLayout(this);
        kader.setBackground(achtergrond);
        kader.addView(web);
        // De app loopt door onder de systeembalken; de pagina zelf blijft ertussen
        onderBalkenDoor();
        kader.setOnApplyWindowInsetsListener((v, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets i = insets.getInsets(
                        WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            }
            v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });
        web.addOnLayoutChangeListener((v, l, b, r, o, ol, ob, or, oo) -> plaatsAchtergrond());
        web.setOnScrollChangeListener((v, x, y, ox, oy) -> plaatsAchtergrond());
        // Het verloop van de pagina op een telefoon, tot de pagina het zelf doorgeeft
        float dp = getResources().getDisplayMetrics().density;
        achtergrond.zetVerloop(getResources().getDisplayMetrics().widthPixels / 2f, 190 * dp, 480 * dp, 0x4a2d17, 0x24130a);
        setContentView(kader);
        web.loadUrl(ADRES);
    }

    private void plaatsAchtergrond() {
        achtergrond.zetPlek(web.getLeft() - web.getScrollX(), web.getTop() - web.getScrollY());
    }

    @SuppressWarnings("deprecation")    // de oude manier is nodig tot en met Android 10
    private void onderBalkenDoor() {
        Window venster = getWindow();
        if (Build.VERSION.SDK_INT >= 30) {
            venster.setDecorFitsSystemWindows(false);
        } else {
            venster.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams p = venster.getAttributes();
            p.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= 30
                    ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                    : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            venster.setAttributes(p);
        }
        // Anders legt Android een waas achter de knoppen onderaan
        if (Build.VERSION.SDK_INT >= 29) venster.setNavigationBarContrastEnforced(false);
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        ((ViewGroup) web.getParent()).removeView(web);
        web.destroy();
        super.onDestroy();
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] rechten, int[] uitslag) {
        if (code != VRAAG_MICROFOON || wachtend == null) return;
        PermissionRequest vraag = wachtend;
        wachtend = null;
        if (magMicrofoon()) {
            geefMicrofoon(vraag);
            return;
        }
        vraag.deny();
        // Een lege uitslag betekent dat de vraag is afgebroken. Na een definitieve weigering
        // toont Android de vraag niet meer; dan kan het alleen nog via de instellingen.
        if (uitslag.length > 0 && !shouldShowRequestPermissionRationale(Manifest.permission.RECORD_AUDIO)) {
            new AlertDialog.Builder(this)
                    .setTitle(R.string.microfoon_uit)
                    .setMessage(R.string.microfoon_uitleg)
                    .setPositiveButton(R.string.instellingen, (d, w) -> startActivity(new Intent(
                            Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                            Uri.fromParts("package", getPackageName(), null))))
                    .setNegativeButton(R.string.annuleren, null)
                    .show();
        }
    }

    private boolean magMicrofoon() {
        return checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
    }

    private static void geefMicrofoon(PermissionRequest vraag) {
        vraag.grant(new String[] {PermissionRequest.RESOURCE_AUDIO_CAPTURE});
    }

    private static boolean isEigen(Uri u) {
        return "https".equals(u.getScheme()) && HOST.equals(u.getHost());
    }

    /**
     * Wat de pagina aan de app doorgeeft. Het tikje is voor js/trillen.js en stuurt de trilmotor
     * rechtstreeks aan, zodat het sterk genoeg is. Het telt voor Android als trillen bij aanraken: staat dat uit, dan trilt de app niet.
     */
    public class Brug {
        private final AudioAttributes soort =
                new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ASSISTANCE_SONIFICATION).build();
        private final Context context;
        private final Vibrator motor;

        Brug(Context context) {
            this.context = context;
            motor = context.getSystemService(Vibrator.class);
        }

        /** Een tikje met een sterkte van 0 tot 1. De website kiest de sterkte. */
        @JavascriptInterface
        public void tril(double sterkte) {
            // Vanaf Android 13 controleert het systeem de instelling zelf
            if (Build.VERSION.SDK_INT < 33 && Settings.System.getInt(
                    context.getContentResolver(), Settings.System.HAPTIC_FEEDBACK_ENABLED, 1) == 0) return;
            motor.vibrate(tikje(Math.max(0, Math.min(1, sterkte))), soort);
        }

        /** Het verloop van de pagina, gemeten in CSS-pixels vanaf de linkerbovenhoek; zie Achtergrond.LEES. */
        @JavascriptInterface
        public void achtergrond(double x, double y, double straal, int binnen, int buiten) {
            float dp = getResources().getDisplayMetrics().density;
            runOnUiThread(() -> achtergrond.zetVerloop(
                    (float) x * dp, (float) y * dp, (float) straal * dp, binnen, buiten));
        }

        private VibrationEffect tikje(double s) {
            if (Build.VERSION.SDK_INT >= 30
                    && motor.areAllPrimitivesSupported(VibrationEffect.Composition.PRIMITIVE_CLICK)) {
                return VibrationEffect.startComposition()
                        .addPrimitive(VibrationEffect.Composition.PRIMITIVE_CLICK, (float) s).compose();
            }
            // Zonder regelbare motor maakt alleen de duur verschil
            return motor.hasAmplitudeControl()
                    ? VibrationEffect.createOneShot(Math.round(12.5 + 12.5 * s), (int) Math.round(25 + 175 * s))
                    : VibrationEffect.createOneShot(Math.round(5 + 20 * s), VibrationEffect.DEFAULT_AMPLITUDE);
        }
    }

    private class Microfoon extends WebChromeClient {
        @Override
        public void onPermissionRequest(PermissionRequest vraag) {
            // Alleen de eigen pagina, en alleen de microfoon
            if (!isEigen(vraag.getOrigin())
                    || !Arrays.asList(vraag.getResources()).contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)) {
                vraag.deny();
            } else if (magMicrofoon()) {
                geefMicrofoon(vraag);
            } else {
                if (wachtend != null) wachtend.deny();
                wachtend = vraag;
                requestPermissions(new String[] {Manifest.permission.RECORD_AUDIO}, VRAAG_MICROFOON);
            }
        }

        @Override
        public void onPermissionRequestCanceled(PermissionRequest vraag) {
            if (vraag.equals(wachtend)) wachtend = null;
        }
    }

    private class Pagina extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (isEigen(u) && u.getPath() != null && u.getPath().startsWith(PAD)) return false;
            // Andere adressen horen in de gewone browser
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, u));
            } catch (ActivityNotFoundException e) { /* geen app die dit kan openen */ }
            return true;
        }

        @Override
        public void onPageFinished(WebView v, String adres) {
            if (isEigen(Uri.parse(adres))) v.evaluateJavascript(Achtergrond.LEES, null);
        }

        @Override
        public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError fout) {
            if (!r.isForMainFrame()) return;
            String html = "<!DOCTYPE html><html lang=nl><meta charset=utf-8>"
                    + "<meta name=viewport content='width=device-width'>"
                    + "<body style='color:#f5dfb3;font-family:serif;text-align:center;padding:25vh 24px'>"
                    + "<h1>" + getString(R.string.geen_verbinding) + "</h1><p>" + getString(R.string.eerste_keer) + "</p>"
                    + "<p><a style='color:inherit;display:inline-block;padding:12px 24px;border:1px solid;border-radius:8px;"
                    + "text-decoration:none' href='" + ADRES + "'>" + getString(R.string.opnieuw) + "</a></p>";
            v.loadDataWithBaseURL(null, html, "text/html", "utf-8", null);
        }

        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            // Android heeft het webproces gestopt, bijvoorbeeld door geheugengebrek: opnieuw beginnen.
            // Gebeurt het meteen weer, dan sluiten in plaats van eindeloos herstarten.
            long nu = SystemClock.elapsedRealtime();
            if (laatsteHerstart != 0 && nu - laatsteHerstart < 30_000) {
                finish();
            } else {
                laatsteHerstart = nu;
                recreate();
            }
            return true;
        }
    }
}
