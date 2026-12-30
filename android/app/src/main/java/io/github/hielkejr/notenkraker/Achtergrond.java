package io.github.hielkejr.notenkraker;

import android.graphics.Canvas;
import android.graphics.ColorFilter;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.RadialGradient;
import android.graphics.Shader;
import android.graphics.drawable.Drawable;

/** Het verloop van de webpagina, doorgetrokken over het hele scherm en dus ook achter de systeembalken. */
class Achtergrond extends Drawable {
    /**
     * Leest het verloop van de pagina (css/stijl.css, html) uit en geeft het door aan
     * MainActivity.Brug, ook als de pagina van grootte verandert.
     */
    static final String LEES = "(() => {"
            + "const e = document.documentElement;"
            + "const lees = () => {"
            + " const m = getComputedStyle(e).backgroundImage.match("
            + "  /circle at ([\\d.]+)(px|%) ([\\d.]+)(px|%), rgb\\((\\d+), (\\d+), (\\d+)\\).*?, rgb\\((\\d+), (\\d+), (\\d+)\\) ([\\d.]+)%/);"
            + " if (!m) return;"
            + " const b = e.offsetWidth, h = e.offsetHeight, n = m.map(Number);"
            + " const x = m[2] === '%' ? b * n[1] / 100 : n[1], y = m[4] === '%' ? h * n[3] / 100 : n[3];"
            + " const straal = Math.hypot(Math.max(x, b - x), Math.max(y, h - y)) * n[11] / 100;"
            + " NotenkrakerApp.achtergrond(x, y, straal, n[5] << 16 | n[6] << 8 | n[7], n[8] << 16 | n[9] << 8 | n[10]);"
            + "};"
            + "new ResizeObserver(lees).observe(e);"
            + "})()";

    private final Paint verf = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.DITHER_FLAG);
    private float links, boven;

    /** Midden en straal in pixels, gemeten vanaf de linkerbovenhoek van de pagina. */
    void zetVerloop(float x, float y, float straal, int binnen, int buiten) {
        verf.setShader(new RadialGradient(x, y, Math.max(1, straal), binnen | 0xff000000, buiten | 0xff000000,
                Shader.TileMode.CLAMP));
        invalidateSelf();
    }

    /** Plek van de linkerbovenhoek van de pagina op het scherm. */
    void zetPlek(float links, float boven) {
        this.links = links;
        this.boven = boven;
        invalidateSelf();
    }

    @Override
    public void draw(Canvas doek) {
        doek.save();
        doek.translate(links, boven);
        doek.drawPaint(verf);
        doek.restore();
    }

    @Override
    public void setAlpha(int alpha) {
        verf.setAlpha(alpha);
    }

    @Override
    public void setColorFilter(ColorFilter filter) {
        verf.setColorFilter(filter);
    }

    @Override
    public int getOpacity() {
        return PixelFormat.OPAQUE;
    }
}
