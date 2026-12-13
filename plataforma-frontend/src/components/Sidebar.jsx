import { useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  House,
  BookOpen,
  Heart,
  BriefcaseBusiness,
  Menu,
  X,
  School,
  Library,
  Files,
  Users,
  LogIn,
  LogOut,
  GraduationCap,
} from "lucide-react";

const sections = [
  ["/inicio", "Inicio", "Inicio", House],
  ["/herramientas", "Material para tutorías", "Material", BookOpen],
  ["/autocuidado", "Autocuidado", "Autocuidado", Heart],
  ["/planeacion", "Herramientas Pedagógicas", "Pedagogía", BriefcaseBusiness],
];
const management = [
  ["/gestion-academica", "Gestión Académica", "Materias", Library],
  ["/gestion-universidades", "Gestión Universidades", "Universidades", School],
  ["/gestion-recursos", "Gestión Recursos", "Recursos", Files],
  ["/usuarios", "Administradores", "Cuentas", Users],
];

export default function Sidebar({ rol, onLogout }) {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const menu = useRef(null);
  const admin = rol === "ADMIN" || rol === "SUPER_ADMIN";
  const controls = management.filter(
    ([path]) => path !== "/usuarios" || rol === "SUPER_ADMIN",
  );
  const Account = admin ? LogOut : LogIn;
  const accountLabel = admin ? "Cerrar sesión" : "Acceso administrador";
  function account() {
    menu.current.close();
    if (admin) onLogout();
    navigate(admin ? "/inicio" : "/login", { replace: admin });
  }

  useEffect(() => {
    menu.current.close();
    if (window.matchMedia("(width < 1024px)").matches) window.scrollTo(0, 0);
  }, [pathname, search]);

  useEffect(() => {
    const phone = window.matchMedia("(width < 768px)");
    const close = () => menu.current?.close();
    phone.addEventListener("change", close);
    return () => phone.removeEventListener("change", close);
  }, []);

  function item([path, label, short, Icon]) {
    const active = pathname === path;
    return (
      <Link
        key={path}
        to={path}
        aria-label={label}
        title={label}
        aria-current={active ? "page" : undefined}
        className={active ? "active" : ""}
        onClick={() => menu.current.close()}
      >
        <Icon className="nav-symbol" aria-hidden="true" size={22} />
        <span className="nav-full">{label}</span>
        <span className="nav-short">{short}</span>
      </Link>
    );
  }
  return (
    <>
      <aside className="sidebar">
        <div className="sidebar-header">
          <h2>TutorDigital</h2>
          <GraduationCap
            aria-label="TutorDigital"
            className="nav-symbol"
            size={32}
          />
        </div>
        <nav className="sidebar-nav" aria-label="Navegación principal">
          <div className="nav-section">
            <span className="nav-section-title">Principal</span>
            {sections.map(item)}
          </div>
          {admin && (
            <div className="nav-section">
              <span className="nav-section-title">Administración</span>
              {controls.map(item)}
            </div>
          )}
        </nav>
        <div className="sidebar-footer">
          <button
            className="btn-logout"
            onClick={account}
            aria-label={accountLabel}
          >
            <Account className="nav-symbol" size={21} />
            <span className="nav-full">{accountLabel}</span>
            <span className="nav-short">{admin ? "Salir" : "Administrar"}</span>
          </button>
        </div>
      </aside>
      <header className="phone-header">
        <Link to="/inicio">
          <GraduationCap size={26} />
          TutorDigital
        </Link>
        <button
          aria-label="Abrir menú"
          aria-haspopup="dialog"
          onClick={() => menu.current.showModal()}
        >
          <Menu />
        </button>
      </header>
      <dialog
        ref={menu}
        className="phone-menu"
        aria-label="Menú de administración"
        onClick={(e) => {
          if (e.target === menu.current) menu.current.close();
        }}
      >
        <div>
          <header>
            Administración
            <button
              aria-label="Cerrar menú"
              onClick={() => menu.current.close()}
            >
              <X />
            </button>
          </header>
          {admin && controls.map(item)}
          <button onClick={account}>
            <Account size={21} />
            {accountLabel}
          </button>
        </div>
      </dialog>
      <nav className="phone-nav" aria-label="Navegación principal">
        {sections.map(item)}
      </nav>
    </>
  );
}
