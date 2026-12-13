import { BookOpen, Heart, BriefcaseBusiness, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import styles from "./Dashboard.module.css";

export default function Dashboard() {
  const icons = [BookOpen, Heart, BriefcaseBusiness];

  const widgets = [
    {
      titulo: "Material para tutorías",
      contenido: "Accede a recursos y materiales para apoyar tus tutorías.",
      ruta: "/herramientas",
      color: "#2563eb",
    },
    {
      titulo: "Autocuidado",
      contenido: "Encuentra recursos para el bienestar y cuidado del tutor.",
      ruta: "/autocuidado",
      color: "#10b981",
    },
    {
      titulo: "Herramientas Pedagógicas",
      contenido:
        "Consulta herramientas y recursos para fortalecer tus estrategias de enseñanza.",
      ruta: "/planeacion",
      color: "#2563eb",
    },
  ];

  return (
    <div className={styles.dashboardContainer}>
      <h1>¡Hola, Tutor!</h1>
      <p className="compact-only">¿Qué necesitas para tu tutoría?</p>

      <div className={styles.gridWidgets}>
        {widgets.map((w, index) => {
          const Icon = icons[index];
          return (
            <Link
              key={index}
              className={`${styles.widget} ${w.ruta ? styles.widgetClickable : ""}`}
              to={w.ruta}
              style={{
                textDecoration: "none",
                borderLeft: `5px solid ${w.color}`,
              }}
            >
              <span className="compact-only home-icon">
                <Icon size={24} />
              </span>
              <ChevronRight className="compact-only home-arrow" size={20} />
              <h3>{w.titulo}</h3>
              <p>{w.contenido}</p>
              {w.ruta && (
                <span className={styles.linkText}>Ir a {w.titulo} →</span>
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
