package hr.platnjak.musculus;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.widget.Button;
import android.widget.ProgressBar;
import android.widget.TextView;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.util.UUID;

/**
 * Updates the app from inside: downloads the newest APK from the site and hands it to Android, which puts it in place of
 * this one. Opened by "Update now" on the site (musculus://azuriraj) and by the notification. Android asks once whether
 * Musculus may install its own updates; from Android 12 on nothing more, before that one tap on "Update" each time.
 * Whatever is downloaded, Android only accepts it signed with the same key as this app.
 */
public class AzuriranjeActivity extends Activity {
    private static final String PAMTI = "azuriranje";

    /** Another name every time: before Android 13 any app could send this one an answer, and it opens what's inside. */
    private final String odgovorIme = "hr.platnjak.musculus.ODGOVOR_INSTALACIJE." + UUID.randomUUID();

    private TextView naslov, tekst;
    private ProgressBar traka;
    private Button gumb, preglednik;
    /** Something is going on: coming back to this screen doesn't start it again. */
    private boolean radi;
    private boolean naEkranu;
    /** Android's question came while this screen wasn't up, when nothing may be opened: asked on the way back. */
    private Intent pitanje;
    /** Android's question has been on the screen and no answer has come. */
    private boolean pitano;
    private final Runnable bezOdgovora = () -> greska(null);

    private final BroadcastReceiver odgovor = new BroadcastReceiver() {
        @Override
        public void onReceive(Context c, Intent sto) {
            int ishod = sto.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
            if (ishod == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                Intent potvrda = sto.getParcelableExtra(Intent.EXTRA_INTENT);
                if (naEkranu) pitaj(potvrda);
                else pitanje = potvrda;
                return;
            }
            pitano = false;
            tekst.removeCallbacks(bezOdgovora);
            if (ishod == PackageInstaller.STATUS_FAILURE_ABORTED) {
                greska(getString(R.string.greska_prekinuto));
            } else if (ishod != PackageInstaller.STATUS_SUCCESS) {
                greska(sto.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
            }
        }
    };

    @Override
    protected void onCreate(Bundle stanje) {
        super.onCreate(stanje);
        setContentView(R.layout.azuriranje);
        naslov = findViewById(R.id.naslov);
        tekst = findViewById(R.id.tekst);
        traka = findViewById(R.id.traka);
        gumb = findViewById(R.id.gumb);
        preglednik = findViewById(R.id.preglednik);
        preglednik.setOnClickListener(v -> startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(getString(R.string.azuriranje) + "/Musculus.apk"))));
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(odgovor, new IntentFilter(odgovorIme), Context.RECEIVER_NOT_EXPORTED);
        else registerReceiver(odgovor, new IntentFilter(odgovorIme));
    }

    @Override
    protected void onDestroy() {
        tekst.removeCallbacks(bezOdgovora);
        unregisterReceiver(odgovor);
        super.onDestroy();
    }

    @Override
    protected void onResume() {
        super.onResume();
        naEkranu = true;
        if (pitanje != null) {
            pitaj(pitanje);
            pitanje = null;
        } else if (pitano) {
            // Its window is gone. When the answer was yes, this app closes within seconds; older phones close it without a word
            // when they don't let the app install anything yet, or have no space.
            tekst.removeCallbacks(bezOdgovora);
            tekst.postDelayed(bezOdgovora, 12_000);
        }
        // Also back from Android's settings, with the permission given there.
        if (!radi) kreni();
    }

    @Override
    protected void onPause() {
        naEkranu = false;
        super.onPause();
    }

    private void pitaj(Intent potvrda) {
        if (potvrda == null) return;
        pitano = true;
        startActivity(potvrda);
    }

    private void kreni() {
        radi = true;
        pitano = false;
        prikazi(R.string.azuriram, getString(R.string.trazim), -1);
        new Thread(() -> {
            try {
                NovaVerzija.Izdanje novo = NovaVerzija.najnovije(this);
                if (novo.broj <= NovaVerzija.ovaj(this)) {
                    runOnUiThread(this::vecNajnovija);
                    return;
                }
                if (Build.VERSION.SDK_INT >= 26 && !getPackageManager().canRequestPackageInstalls()) {
                    runOnUiThread(this::traziDozvolu);
                    return;
                }
                File apk = File.createTempFile("Musculus", ".apk", getCacheDir());
                try {
                    skini(apk, novo.verzija);
                    // Left with Back meanwhile: then it wasn't wanted.
                    if (isDestroyed()) return;
                    runOnUiThread(() -> prikazi(R.string.jos_malo, getString(R.string.instaliram), -1));
                    instaliraj(apk);
                } finally {
                    apk.delete();
                }
            } catch (Exception e) {
                runOnUiThread(() -> greska(e instanceof IOException ? getString(R.string.greska_mreza) : e.getMessage()));
            }
        }).start();
    }

    private void skini(File apk, String verzija) throws Exception {
        HttpURLConnection veza = NovaVerzija.otvori(this, "/Musculus.apk");
        try (InputStream ulaz = veza.getInputStream(); OutputStream izlaz = new FileOutputStream(apk)) {
            int ukupno = veza.getContentLength(), ima = 0;
            byte[] dio = new byte[16 * 1024];
            for (int n; (n = ulaz.read(dio)) > 0; ) {
                izlaz.write(dio, 0, n);
                ima += n;
                int posto = ukupno > 0 ? (int) (100L * ima / ukupno) : -1;
                runOnUiThread(() -> prikazi(R.string.azuriram, getString(R.string.skidam, verzija), posto));
            }
        } finally {
            veza.disconnect();
        }
        PackageInfo sto = getPackageManager().getPackageArchiveInfo(apk.getPath(), 0);
        if (sto == null || !getPackageName().equals(sto.packageName) || sto.versionCode <= NovaVerzija.ovaj(this)) {
            throw new IllegalStateException(getString(R.string.greska_datoteka));
        }
    }

    private void instaliraj(File apk) throws Exception {
        PackageInstaller instalacije = getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams kako = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        kako.setAppPackageName(getPackageName());
        kako.setSize(apk.length());
        if (Build.VERSION.SDK_INT >= 31) kako.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        int broj = instalacije.createSession(kako);
        try (PackageInstaller.Session instalacija = instalacije.openSession(broj)) {
            try (InputStream ulaz = new FileInputStream(apk); OutputStream izlaz = instalacija.openWrite("Musculus", 0, apk.length())) {
                byte[] dio = new byte[64 * 1024];
                for (int n; (n = ulaz.read(dio)) > 0; ) izlaz.write(dio, 0, n);
                instalacija.fsync(izlaz);
            }
            pamti().edit().putLong("krenulo", System.currentTimeMillis()).commit();
            Intent javi = new Intent(odgovorIme).setPackage(getPackageName());
            // Android adds how it went to this intent, so it can't be immutable.
            instalacija.commit(PendingIntent.getBroadcast(this, broj, javi, PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0)).getIntentSender());
        }
    }

    private SharedPreferences pamti() {
        return getSharedPreferences(PAMTI, MODE_PRIVATE);
    }

    /** Whether the version that has just been installed came through this screen; asked once. */
    static boolean krenulo(Context c) {
        SharedPreferences pamti = c.getSharedPreferences(PAMTI, MODE_PRIVATE);
        long kada = pamti.getLong("krenulo", 0);
        pamti.edit().remove("krenulo").apply();
        return System.currentTimeMillis() - kada < 10 * 60 * 1000L;
    }

    private void traziDozvolu() {
        prikazi(R.string.dozvola_naslov, getString(R.string.dozvola_tekst), -2);
        gumb(R.string.dozvola_gumb, v -> startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName()))));
        radi = false;
    }

    private void vecNajnovija() {
        prikazi(R.string.najnovija_naslov, getString(R.string.najnovija_tekst), -2);
        gumb(R.string.otvori, v -> {
            startActivity(getPackageManager().getLaunchIntentForPackage(getPackageName()));
            finish();
        });
    }

    private void greska(String zasto) {
        prikazi(R.string.greska_naslov, zasto == null || zasto.isEmpty() ? getString(R.string.greska_nepoznata) : zasto, -2);
        gumb(R.string.ponovi, v -> kreni());
        preglednik.setVisibility(View.VISIBLE);
    }

    /** @param posto how much is done, -1 for "working on it", -2 for no bar at all */
    private void prikazi(int n, String t, int posto) {
        naslov.setText(n);
        tekst.setText(t);
        traka.setVisibility(posto == -2 ? View.INVISIBLE : View.VISIBLE);
        traka.setIndeterminate(posto < 0);
        if (posto >= 0) traka.setProgress(posto);
        gumb.setVisibility(View.INVISIBLE);
        preglednik.setVisibility(View.INVISIBLE);
    }

    private void gumb(int natpis, View.OnClickListener sto) {
        gumb.setText(natpis);
        gumb.setOnClickListener(sto);
        gumb.setVisibility(View.VISIBLE);
    }
}
