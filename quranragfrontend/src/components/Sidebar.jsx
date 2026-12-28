import { conversationTitle, groupByDay } from "../history";
import { CloseIcon, LogOutIcon, Logo, PlusIcon } from "./Icons";

export default function Sidebar({ busy, conversations, currentId, onClose, onDelete, onLogout, onNew, onOpen, profile }) {
  return <>
    <div className="brand"><Logo /><strong>Ruang Jelajah</strong>
      {onClose && <button aria-label="Tutup menu" className="icon-button" onClick={onClose} type="button"><CloseIcon /></button>}</div>
    <button className="new-question" disabled={busy} onClick={onNew} type="button"><PlusIcon />Pertanyaan baru</button>
    <nav aria-label="Riwayat pertanyaan" className="history">
      {!conversations.length && <p>Pertanyaan Anda akan tersimpan di sini, di browser ini saja.</p>}
      {groupByDay(conversations).map(([name, items]) => <section key={name}><h2>{name}</h2><ul>{items.map((item) => {
        const title = conversationTitle(item);
        return <li key={item.id}>
          <button aria-current={item.id === currentId ? "true" : undefined} disabled={busy && item.id !== currentId} onClick={() => onOpen(item.id)} title={title} type="button">{title}</button>
          <button aria-label={`Hapus ${title}`} className="icon-button" disabled={busy} onClick={() => onDelete(item.id)} type="button"><CloseIcon size={16} /></button>
        </li>;
      })}</ul></section>)}
    </nav>
    <div className="account"><span aria-hidden="true" className="avatar">{profile.name.charAt(0).toUpperCase()}</span><span>{profile.name}</span>
      <button aria-label="Keluar dan hapus riwayat" className="icon-button" onClick={onLogout} title="Keluar dan hapus riwayat" type="button"><LogOutIcon /></button></div>
  </>;
}
