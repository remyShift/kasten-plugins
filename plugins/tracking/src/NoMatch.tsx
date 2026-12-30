import { useMessages } from './context';

export function NoMatch() {
  const messages = useMessages();
  return <p className="card px-5 py-4">{messages.pinned.noMatch}</p>;
}
