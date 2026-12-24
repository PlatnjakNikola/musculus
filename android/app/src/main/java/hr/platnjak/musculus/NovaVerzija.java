package hr.platnjak.musculus;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Looks a few times a day whether the site has a newer APK than this one (/apk.json) and says so in a notification that
 * leads straight to the update. The website inside the app needs none of this, it updates itself.
 */
public class NovaVerzija extends JobService {
    private static final int POSAO = 1;
    private static final int OBAVIJEST = 1;
    private static final String KANAL = "verzije";
    private static final long SVAKIH = 6 * 60 * 60 * 1000L;
    /** The same version is mentioned again after this long, for someone who swiped the first message away. */
    private static final long PONOVI = 3 * 24 * 60 * 60 * 1000L;

    static class Izdanje {
        final int broj;
        final String verzija;

        Izdanje(int broj, String verzija) {
            this.broj = broj;
            this.verzija = verzija;
        }
    }

    static void zakazi(Context c) {
        try {
            JobScheduler raspored = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
            for (JobInfo posao : raspored.getAllPendingJobs()) {
                if (posao.getId() == POSAO) return;
            }
            raspored.schedule(new JobInfo.Builder(POSAO, new ComponentName(c, NovaVerzija.class))
                    .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                    .setPeriodic(SVAKIH)
                    .setPersisted(true)
                    .build());
        } catch (RuntimeException e) {
            // Some makers' phones fail at this. The app has to open all the same; there the screen inside it tells of a new version.
        }
    }

    @Override
    public boolean onStartJob(JobParameters posao) {
        new Thread(() -> {
            try {
                Izdanje novo = najnovije(this);
                if (novo.broj > ovaj(this)) javi(this, novo);
            } catch (Exception e) {
                // No connection, or the site is away for a moment: the next check comes in a few hours.
            }
            jobFinished(posao, false);
        }).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters posao) {
        return false;
    }

    static HttpURLConnection otvori(Context c, String put) throws IOException {
        HttpURLConnection veza = (HttpURLConnection) new URL(c.getString(R.string.azuriranje) + put).openConnection();
        veza.setConnectTimeout(20_000);
        veza.setReadTimeout(30_000);
        veza.setUseCaches(false);
        // As it is, so its length is known while it downloads.
        veza.setRequestProperty("Accept-Encoding", "identity");
        if (veza.getResponseCode() != 200) throw new IOException("The site answered " + veza.getResponseCode());
        return veza;
    }

    static Izdanje najnovije(Context c) throws Exception {
        HttpURLConnection veza = otvori(c, "/apk.json");
        try (InputStream ulaz = veza.getInputStream()) {
            ByteArrayOutputStream tekst = new ByteArrayOutputStream();
            byte[] dio = new byte[1024];
            for (int n; (n = ulaz.read(dio)) > 0 && tekst.size() < 10_000; ) tekst.write(dio, 0, n);
            JSONObject o = new JSONObject(tekst.toString("UTF-8"));
            return new Izdanje(o.getInt("broj"), o.getString("verzija"));
        } finally {
            veza.disconnect();
        }
    }

    static int ovaj(Context c) {
        try {
            return c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionCode;
        } catch (Exception e) {
            return Integer.MAX_VALUE;
        }
    }

    private static Notification.Builder obavijest(Context c) {
        if (Build.VERSION.SDK_INT < 26) return new Notification.Builder(c);
        NotificationChannel kanal = new NotificationChannel(KANAL, c.getString(R.string.kanal_verzije), NotificationManager.IMPORTANCE_DEFAULT);
        c.getSystemService(NotificationManager.class).createNotificationChannel(kanal);
        return new Notification.Builder(c, KANAL);
    }

    private static void prikazi(Context c, Notification.Builder o, Intent kamo) {
        PendingIntent dodir = PendingIntent.getActivity(c, 0, kamo.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0));
        o.setSmallIcon(R.drawable.ic_obavijest).setContentIntent(dodir).setAutoCancel(true);
        ((NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).notify(OBAVIJEST, o.build());
    }

    private static void javi(Context c, Izdanje novo) {
        SharedPreferences pamti = c.getSharedPreferences(KANAL, MODE_PRIVATE);
        long sada = System.currentTimeMillis();
        if (pamti.getInt("javljeno", 0) == novo.broj && sada - pamti.getLong("kada", 0) < PONOVI) return;
        // Not allowed to say anything (yet): then it wasn't said, and the first check after that will.
        if (Build.VERSION.SDK_INT >= 24 && !c.getSystemService(NotificationManager.class).areNotificationsEnabled()) return;
        prikazi(c, obavijest(c)
                .setContentTitle(c.getString(R.string.nova_naslov, novo.verzija))
                .setContentText(c.getString(R.string.nova_tekst)), new Intent(c, AzuriranjeActivity.class));
        pamti.edit().putInt("javljeno", novo.broj).putLong("kada", sada).apply();
    }

    /** After an update nobody had to confirm the app has simply closed, so this is what says that it worked. */
    static void javiGotovo(Context c) {
        Intent app = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        if (app == null) return;
        prikazi(c, obavijest(c).setContentTitle(c.getString(R.string.gotovo_naslov)).setContentText(c.getString(R.string.gotovo_tekst)), app);
    }

    static void makniObavijest(Context c) {
        ((NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).cancel(OBAVIJEST);
    }
}
