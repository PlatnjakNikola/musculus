package hr.platnjak.musculus;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Android has just put a newer version in place of this one. */
public class Azurirano extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent sto) {
        if (!Intent.ACTION_MY_PACKAGE_REPLACED.equals(sto.getAction())) return;
        NovaVerzija.makniObavijest(c);
        if (AzuriranjeActivity.krenulo(c)) NovaVerzija.javiGotovo(c);
    }
}
