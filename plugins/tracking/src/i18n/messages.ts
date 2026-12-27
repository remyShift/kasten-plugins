import { en } from './en';
import { fr, type Messages } from './fr';

export function messagesFor(locale: string): Messages {
  return locale.toLowerCase().startsWith('fr') ? fr : en;
}
