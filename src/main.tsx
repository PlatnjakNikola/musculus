import '@fontsource-variable/gabarito';
import './styles.css';
import { ucitajJezik } from './lib/ucitajJezik';

// The language first: every text in the app is read from it the moment the app's code runs.
void ucitajJezik().then(() => import('./pokreni'));
