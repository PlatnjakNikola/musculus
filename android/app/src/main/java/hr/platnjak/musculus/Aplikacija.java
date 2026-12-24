package hr.platnjak.musculus;

import android.app.Application;

/** Runs whenever anything of the app does, also right after an update: the check for a new version is always scheduled. */
public class Aplikacija extends Application {
    @Override
    public void onCreate() {
        super.onCreate();
        NovaVerzija.zakazi(this);
    }
}
