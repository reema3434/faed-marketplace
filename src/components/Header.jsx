import Icon from './Icon';
export default function Header({ title, onBack, children }) {
  return (
    <header className="topbar">
      {onBack && <button className="iconbtn" onClick={onBack} aria-label="رجوع"><Icon name="back" /></button>}
      <h1>{title}</h1>
      {children}
    </header>
  );
}
