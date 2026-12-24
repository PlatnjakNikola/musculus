import { useEffect, useRef, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react';

type Ostalo = Omit<InputHTMLAttributes<HTMLInputElement> & TextareaHTMLAttributes<HTMLTextAreaElement>, 'onBlur' | 'onChange' | 'defaultValue' | 'value'>;

/**
 * A text box that saves by itself: when it's left, and when the screen or the sheet around it closes with the cursor
 * still in it. Android's back button does just that, and the box then never hears that it was left.
 */
export function PoljeKojePamti({ pocetno, onSpremi, kao = 'input', ...ostalo }: {
  pocetno: string;
  onSpremi: (tekst: string) => unknown;
  kao?: 'input' | 'textarea';
} & Ostalo) {
  const spremljeno = useRef(pocetno);
  const tekst = useRef(pocetno);
  const zadnji = useRef(onSpremi);
  zadnji.current = onSpremi;
  const spremi = () => {
    if (tekst.current === spremljeno.current) return;
    spremljeno.current = tekst.current;
    void zadnji.current(tekst.current);
  };
  useEffect(() => {
    // Swiped away from the phone's list of apps, there is no closing at all, only this.
    const odlazi = () => { if (document.visibilityState === 'hidden') spremi(); };
    document.addEventListener('visibilitychange', odlazi);
    return () => { document.removeEventListener('visibilitychange', odlazi); spremi(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const zajednicko = { ...ostalo, autoComplete: 'off', defaultValue: pocetno, onBlur: spremi, onChange: (e: { target: { value: string } }) => { tekst.current = e.target.value; } };
  return kao === 'textarea' ? <textarea {...zajednicko} /> : <input {...zajednicko} />;
}
