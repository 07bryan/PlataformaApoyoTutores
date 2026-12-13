import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import "./Login.css";
import logo from "../assets/Logo.jpeg";
import ServerStatusModal from "./ServerStatusModal";

function Login({ onLoginSuccess }) {
  const navigate = useNavigate();
  const [correo, setCorreo] = useState("");
  const [password, setPassword] = useState("");
  const [mensajeError, setMensajeError] = useState("");
  const [servidorIniciando, setServidorIniciando] = useState(false);
  const [segundos, setSegundos] = useState(60);
  useEffect(() => {
    if (!servidorIniciando) {
      return;
    }

    const intervalo = setInterval(() => {
      setSegundos((actual) => {
        if (actual <= 1) {
          clearInterval(intervalo);
          setServidorIniciando(false);
          return 0;
        }

        return actual - 1;
      });
    }, 1000);

    return () => clearInterval(intervalo);
  }, [servidorIniciando]);

  const [enviando, setEnviando] = useState(false);

  const manejarEnvio = async (e) => {
    e.preventDefault();
    setMensajeError("");
    setEnviando(true);
    const aviso = setTimeout(() => setServidorIniciando(true), 10000);
    try {
      const { data } = await api.post("/api/auth/login", { correo, password }, { timeout: 70000 });
      if (!data.token || !["ADMIN", "SUPER_ADMIN"].includes(data.rol)) {
        setMensajeError("Acceso exclusivo para administradores.");
        return;
      }
      onLoginSuccess(data);
      navigate("/inicio", { replace: true });
    } catch (error) {
      setMensajeError(error.response?.data?.error || "No fue posible iniciar sesión. Intenta nuevamente.");
    } finally {
      clearTimeout(aviso);
      setServidorIniciando(false);
      setSegundos(60);
      setEnviando(false);
    }
  };
  return (
    <>
      {servidorIniciando && <ServerStatusModal segundos={segundos} />}
      <div className="login-container">
        <div className="login-brand">
          <span className="brand-name">TutorDigital</span>

          <h1>Herramientas para tutores</h1>

          <p>
            Una plataforma de apoyo para fortalecer el trabajo de los tutores.
          </p>

          <div className="brand-features">
            <span>✓ Material académico</span>
            <span>✓ Herramientas pedagógicas</span>
            <span>✓ Recursos para tutores</span>
          </div>

          <span className="brand-foundation">
            Fundación Antivirus para la Deserción
          </span>
        </div>
        <form className="login-card" onSubmit={manejarEnvio}>
          <img src={logo} alt="Logo Fundación" className="login-logo" />
          <h2 className="login-title">Acceso administrativo</h2>
          <p className="login-subtitle">Ingresa con tu cuenta de administrador</p>

          {mensajeError && <div className="error-msg">{mensajeError}</div>}

          <input
            type="email"
            placeholder="Correo electrónico"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            required
          />

          <input
            type="password"
            placeholder="Contraseña"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <button disabled={enviando} type="submit" className="login-btn">
            Iniciar Sesión
          </button>
          <Link to="/inicio">Volver al inicio</Link>
        </form>
      </div>
    </>
  );
}

export default Login;
