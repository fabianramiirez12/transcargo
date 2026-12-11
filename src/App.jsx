// ============================================
// src/App.jsx — TransCargo con Asignación de Conductores
// ============================================
// Cambios principales en esta versión:
// - Los viajes ahora guardan conductorId (UID del conductor) + conductorNombre
// - Al crear/editar viajes, admin selecciona entre conductores reales (activos)
// - Conductor solo ve SUS viajes (filtrados por conductorId)
// - Conductor puede marcar sus viajes como completados
// - Admin sigue teniendo control total (editar, eliminar, pagar)
// ============================================

import { useState, useEffect } from "react";

import {
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";

import {
  collection,
  addDoc,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  serverTimestamp,
} from "firebase/firestore";

import { auth, db } from "./firebase";

import {
  Truck, Users, MapPin, DollarSign, LogOut, ArrowLeft,
  Plus, List, FileText, CheckCircle, Clock,
  User, Lock, Calendar, Package, Mail, AlertCircle, Loader,
  Edit, Trash2, UserX, UserCheck, DollarSign as Dollar, Flag,
} from "lucide-react";


// ============================================
// HOOKS
// ============================================

function useAuth() {
  const [usuario, setUsuario] = useState(null);
  const [datosUsuario, setDatosUsuario] = useState(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    const desuscribir = onAuthStateChanged(auth, (user) => {
      if (user) {
        setUsuario(user);
        const refDoc = doc(db, "usuarios", user.uid);
        onSnapshot(refDoc, (snap) => {
          if (snap.exists()) setDatosUsuario({ id: snap.id, ...snap.data() });
        });
      } else {
        setUsuario(null);
        setDatosUsuario(null);
      }
      setCargando(false);
    });
    return () => desuscribir();
  }, []);

  return { usuario, datosUsuario, cargando };
}

function useColeccion(nombreColeccion) {
  const [datos, setDatos] = useState([]);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    const ref = collection(db, nombreColeccion);
    const desuscribir = onSnapshot(ref, (snap) => {
      const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setDatos(docs);
      setCargando(false);
    });
    return () => desuscribir();
  }, [nombreColeccion]);

  return { datos, cargando };
}


// ============================================
// COMPONENTE PRINCIPAL: App
// ============================================
export default function App() {
  const { usuario, datosUsuario, cargando: cargandoAuth } = useAuth();
  const [pantalla, setPantalla] = useState("login");
  const [item, setItem] = useState(null);

  const { datos: camiones, cargando: cargandoCam } = useColeccion("camiones");
  const { datos: clientes, cargando: cargandoCli } = useColeccion("clientes");
  const { datos: viajes } = useColeccion("viajes");
  const { datos: usuarios } = useColeccion("usuarios");

  const irA = (p, i = null) => { setPantalla(p); setItem(i); };
  const cerrarSesion = async () => { await signOut(auth); setPantalla("login"); };

  if (cargandoAuth) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <Loader size={40} className="animate-spin text-blue-600 mx-auto mb-4" />
          <p className="text-slate-500">Cargando TransCargo...</p>
        </div>
      </div>
    );
  }

  if (!usuario || !datosUsuario) {
    if (pantalla === "registro") return <Registro irA={irA} />;
    return <Login irA={irA} />;
  }

  if (datosUsuario.activo === false) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md text-center">
          <UserX size={48} className="mx-auto text-red-500 mb-4" />
          <h2 className="text-xl font-bold text-slate-800 mb-2">Cuenta desactivada</h2>
          <p className="text-slate-500 text-sm mb-6">
            Tu cuenta ha sido desactivada. Contacta al administrador.
          </p>
          <button onClick={cerrarSesion} className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg">
            Cerrar sesión
          </button>
        </div>
      </div>
    );
  }

  if (pantalla === "login" || pantalla === "registro") {
    setPantalla(datosUsuario.rol === "admin" ? "menuAdmin" : "menuConductor");
    return null;
  }

  // Lista de conductores disponibles (rol=conductor y activo!=false)
  const conductoresDisponibles = usuarios.filter(
    (u) => u.rol === "conductor" && u.activo !== false
  );

  // Viajes filtrados según el rol:
  // - Admin ve todos
  // - Conductor solo ve los suyos (conductorId == su uid)
  const viajesVisibles = datosUsuario.rol === "conductor"
    ? viajes.filter((v) => v.conductorId === datosUsuario.id)
    : viajes;

  const props = { usuario: datosUsuario, irA, cerrarSesion };

  // ==========================================
  // CRUD CAMIONES
  // ==========================================
  const guardarCamion = async (datos) => {
    await addDoc(collection(db, "camiones"), {
      ...datos, estado: "Disponible",
      creadoPor: auth.currentUser.uid, creadoEn: serverTimestamp(),
    });
    irA("verCamiones");
  };

  const editarCamion = async (id, datos) => {
    await updateDoc(doc(db, "camiones", id), datos);
    irA("verCamiones");
  };

  const eliminarCamion = async (id) => {
    if (!confirm("¿Seguro que quieres eliminar este camión?")) return;
    try {
      await deleteDoc(doc(db, "camiones", id));
      irA("verCamiones");
    } catch (e) { alert("Error: " + e.message); }
  };

  // ==========================================
  // CRUD CLIENTES
  // ==========================================
  const guardarCliente = async (datos) => {
    await addDoc(collection(db, "clientes"), {
      ...datos, creadoPor: auth.currentUser.uid, creadoEn: serverTimestamp(),
    });
    irA("verClientes");
  };

  const editarCliente = async (id, datos) => {
    await updateDoc(doc(db, "clientes", id), datos);
    irA("verClientes");
  };

  const eliminarCliente = async (id) => {
    if (!confirm("¿Seguro que quieres eliminar este cliente?")) return;
    try {
      await deleteDoc(doc(db, "clientes", id));
      irA("verClientes");
    } catch (e) { alert("Error: " + e.message); }
  };

  // ==========================================
  // CRUD VIAJES — con asignación de conductores
  // ==========================================
  const guardarViaje = async (datos) => {
    await addDoc(collection(db, "viajes"), {
      ...datos,                                // cliente, origen, destino, camion, valor, conductorId, conductorNombre
      estado: "Activo",
      pagado: false,
      fecha: new Date().toISOString().split("T")[0],
      creadoPor: auth.currentUser.uid,
      creadoEn: serverTimestamp(),
    });
    irA("viajesActivos");
  };

  const editarViaje = async (id, datos) => {
    await updateDoc(doc(db, "viajes", id), datos);
    irA("viajesActivos");
  };

  const eliminarViaje = async (id) => {
    if (!confirm("¿Seguro que quieres eliminar este viaje?")) return;
    try {
      await deleteDoc(doc(db, "viajes", id));
      irA("viajesActivos");
    } catch (e) { alert("Error: " + e.message); }
  };

  // Completar viaje (admin o conductor dueño)
  const completarViaje = async (id) => {
    if (!confirm("¿Marcar este viaje como completado?")) return;
    try {
      await updateDoc(doc(db, "viajes", id), {
        estado: "Completado",
        fechaCompletado: serverTimestamp(),
      });
    } catch (e) { alert("Error: " + e.message); }
  };

  // Marcar pagado (solo admin)
  const marcarPagado = async (id) => {
    if (!confirm("¿Marcar este viaje como pagado?")) return;
    try {
      await updateDoc(doc(db, "viajes", id), {
        pagado: true,
        fechaPago: serverTimestamp(),
      });
    } catch (e) { alert("Error: " + e.message); }
  };

  // ==========================================
  // USUARIOS (activar/desactivar)
  // ==========================================
  const toggleUsuarioActivo = async (id, activoActual) => {
    const nuevoEstado = activoActual === false ? true : false;
    const accion = nuevoEstado ? "activar" : "desactivar";
    if (!confirm(`¿Seguro que quieres ${accion} este usuario?`)) return;
    try {
      await updateDoc(doc(db, "usuarios", id), {
        activo: nuevoEstado,
        [nuevoEstado ? "activadoEn" : "desactivadoEn"]: serverTimestamp(),
      });
    } catch (e) { alert("Error: " + e.message); }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* MENÚS */}
      {pantalla === "menuAdmin" && <MenuAdmin {...props} />}
      {pantalla === "menuConductor" && <MenuConductor {...props} viajes={viajesVisibles} />}

      {/* CAMIONES */}
      {pantalla === "camiones" && <SubmenuCamiones {...props} />}
      {pantalla === "registrarCamion" && <FormularioEntidad {...props} titulo="Registrar Camión" campos={camposCamion} onGuardar={guardarCamion} volverA="camiones" color="blue" />}
      {pantalla === "editarCamion" && <FormularioEntidad {...props} titulo="Editar Camión" campos={camposCamion} inicial={item} onGuardar={(d) => editarCamion(item.id, d)} volverA="verCamiones" color="blue" textoBoton="Guardar Cambios" />}
      {pantalla === "verCamiones" && <VerCamiones {...props} camiones={camiones} cargando={cargandoCam} />}
      {pantalla === "infoCamion" && <InfoCamion {...props} camion={item} onEditar={() => irA("editarCamion", item)} onEliminar={() => eliminarCamion(item.id)} />}

      {/* CLIENTES */}
      {pantalla === "clientes" && <SubmenuClientes {...props} />}
      {pantalla === "registrarCliente" && <FormularioEntidad {...props} titulo="Registrar Cliente" campos={camposCliente} onGuardar={guardarCliente} volverA="clientes" color="green" />}
      {pantalla === "editarCliente" && <FormularioEntidad {...props} titulo="Editar Cliente" campos={camposCliente} inicial={item} onGuardar={(d) => editarCliente(item.id, d)} volverA="verClientes" color="green" textoBoton="Guardar Cambios" />}
      {pantalla === "verClientes" && <VerClientes {...props} clientes={clientes} cargando={cargandoCli} />}
      {pantalla === "infoCliente" && <InfoCliente {...props} cliente={item} onEditar={() => irA("editarCliente", item)} onEliminar={() => eliminarCliente(item.id)} />}

      {/* VIAJES */}
      {pantalla === "viajes" && <SubmenuViajes {...props} />}
      {pantalla === "crearViaje" && <FormularioViaje {...props} clientes={clientes} camiones={camiones} conductores={conductoresDisponibles} onGuardar={guardarViaje} titulo="Crear Viaje" textoBoton="Crear Viaje" volverA="viajes" />}
      {pantalla === "editarViaje" && <FormularioViaje {...props} viaje={item} clientes={clientes} camiones={camiones} conductores={conductoresDisponibles} onGuardar={(d) => editarViaje(item.id, d)} titulo="Editar Viaje" textoBoton="Guardar Cambios" volverA="infoViaje" volverItem={item} />}
      {pantalla === "viajesActivos" && <VerViajes {...props} viajes={viajesVisibles.filter((v) => v.estado === "Activo")} titulo="Viajes Activos" onClickViaje={(v) => irA("infoViaje", v)} />}
      {pantalla === "historialViajes" && <VerViajes {...props} viajes={viajesVisibles.filter((v) => v.estado === "Completado")} titulo="Historial" onClickViaje={(v) => irA("infoViaje", v)} />}
      {pantalla === "infoViaje" && <InfoViaje {...props} viaje={item} onEditar={() => irA("editarViaje", item)} onEliminar={() => eliminarViaje(item.id)} onCompletar={() => completarViaje(item.id)} onPagar={() => marcarPagado(item.id)} />}

      {/* TESORERÍA (solo admin) */}
      {pantalla === "tesoreria" && <SubmenuTesoreria {...props} />}
      {pantalla === "ticketsAbiertos" && <TicketsAbiertos {...props} viajes={viajes.filter((v) => !v.pagado)} onPagar={marcarPagado} />}
      {pantalla === "simularFactura" && <SimularFactura {...props} viajes={viajes.filter((v) => !v.pagado)} />}
      {pantalla === "historialPagos" && <HistorialPagos {...props} viajes={viajes.filter((v) => v.pagado)} />}

      {/* USUARIOS (solo admin) */}
      {pantalla === "usuarios" && <GestionUsuarios {...props} usuarios={usuarios} onToggle={toggleUsuarioActivo} />}
    </div>
  );
}

const camposCamion = [
  { key: "placa", label: "Placa", placeholder: "ABC-123" },
  { key: "marca", label: "Marca", placeholder: "Volvo" },
  { key: "modelo", label: "Modelo", placeholder: "FH16" },
  { key: "capacidad", label: "Capacidad", placeholder: "30 ton" },
];

const camposCliente = [
  { key: "nombre", label: "Nombre / Razón Social", placeholder: "Distribuidora XYZ" },
  { key: "nit", label: "NIT / Documento", placeholder: "900123456" },
  { key: "telefono", label: "Teléfono", placeholder: "3001234567" },
  { key: "ciudad", label: "Ciudad", placeholder: "Bogotá" },
];


// ============================================
// AUTH (sin cambios)
// ============================================

function Login({ irA }) {
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setErr("");
    if (!email || !pass) { setErr("Completa todos los campos"); return; }
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email, pass);
    } catch (e) {
      if (e.code === "auth/invalid-credential" || e.code === "auth/user-not-found") setErr("Email o contraseña incorrectos");
      else if (e.code === "auth/too-many-requests") setErr("Demasiados intentos, espera un momento");
      else setErr("Error: " + e.message);
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-600 to-blue-900 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl p-8 w-full max-w-md">
        <div className="text-center mb-8">
          <div className="bg-blue-100 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4">
            <Truck size={40} className="text-blue-600" />
          </div>
          <h1 className="text-2xl font-bold text-slate-800">TransCargo</h1>
          <p className="text-slate-500 text-sm mt-1">Administrador de Viajes y Cargas</p>
        </div>
        {err && <MsgError texto={err} />}
        <div className="space-y-4 mb-6">
          <Campo label="Correo electrónico" valor={email} onChange={setEmail} placeholder="tu@email.com" tipo="email" icono={Mail} />
          <Campo label="Contraseña" valor={pass} onChange={setPass} placeholder="••••••••" tipo="password" icono={Lock} />
        </div>
        <button onClick={submit} disabled={loading}
          className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-medium py-3 rounded-lg transition">
          {loading ? "Ingresando..." : "Ingresar"}
        </button>
        <p className="text-center text-sm text-slate-500 mt-6">
          ¿No tienes cuenta?{" "}
          <button onClick={() => irA("registro")} className="text-blue-600 font-medium hover:underline">Crear cuenta</button>
        </p>
      </div>
    </div>
  );
}

function Registro({ irA }) {
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [rol, setRol] = useState("conductor");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setErr("");
    if (!nombre || !email || !pass) { setErr("Completa todos los campos"); return; }
    if (pass.length < 6) { setErr("La contraseña debe tener al menos 6 caracteres"); return; }
    setLoading(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, pass);
      await setDoc(doc(db, "usuarios", cred.user.uid), {
        nombre, email, rol, activo: true, creadoEn: serverTimestamp(),
      });
    } catch (e) {
      if (e.code === "auth/email-already-in-use") setErr("Este correo ya está registrado");
      else if (e.code === "auth/weak-password") setErr("Contraseña muy débil");
      else setErr("Error: " + e.message);
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-600 to-blue-900 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl p-8 w-full max-w-md">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-slate-800">Crear Cuenta</h1>
          <p className="text-slate-500 text-sm mt-1">Únete a TransCargo</p>
        </div>
        {err && <MsgError texto={err} />}
        <div className="space-y-4">
          <Campo label="Nombre completo" valor={nombre} onChange={setNombre} placeholder="Juan Pérez" icono={User} />
          <Campo label="Correo electrónico" valor={email} onChange={setEmail} placeholder="tu@email.com" tipo="email" icono={Mail} />
          <Campo label="Contraseña" valor={pass} onChange={setPass} placeholder="Mínimo 6 caracteres" tipo="password" icono={Lock} />
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Tipo de usuario</label>
            <div className="grid grid-cols-2 gap-3">
              {["admin", "conductor"].map((r) => (
                <button key={r} onClick={() => setRol(r)}
                  className={`py-3 px-4 rounded-lg border-2 transition text-sm ${rol === r ? "border-blue-600 bg-blue-50 text-blue-700 font-medium" : "border-slate-200 text-slate-600"}`}>
                  {r === "admin" ? "Administrador" : "Conductor"}
                </button>
              ))}
            </div>
          </div>
        </div>
        <button onClick={submit} disabled={loading}
          className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-medium py-3 rounded-lg transition mt-6">
          {loading ? "Creando cuenta..." : "Crear Cuenta"}
        </button>
        <p className="text-center text-sm text-slate-500 mt-6">
          ¿Ya tienes cuenta?{" "}
          <button onClick={() => irA("login")} className="text-blue-600 font-medium hover:underline">Iniciar sesión</button>
        </p>
      </div>
    </div>
  );
}


// ============================================
// MENÚS
// ============================================

function MenuAdmin({ usuario, irA, cerrarSesion }) {
  const mods = [
    { id: "camiones", t: "Camiones", ic: Truck, c: "bg-blue-500", d: "Gestionar flota" },
    { id: "clientes", t: "Clientes", ic: Users, c: "bg-green-500", d: "Gestionar clientes" },
    { id: "viajes", t: "Viajes", ic: MapPin, c: "bg-orange-500", d: "Gestionar viajes" },
    { id: "tesoreria", t: "Tesorería", ic: DollarSign, c: "bg-purple-500", d: "Pagos y facturas" },
    { id: "usuarios", t: "Usuarios", ic: User, c: "bg-slate-600", d: "Gestionar usuarios" },
  ];
  return (
    <div>
      <Header titulo="Panel Administrador" usuario={usuario} cerrarSesion={cerrarSesion} />
      <div className="p-4">
        <h2 className="text-xl font-bold text-slate-800">Bienvenido, {usuario.nombre}</h2>
        <p className="text-slate-500 text-sm mb-6">Selecciona un módulo</p>
        <div className="grid grid-cols-2 gap-4">
          {mods.map((m) => {
            const I = m.ic;
            return (
              <button key={m.id} onClick={() => irA(m.id)}
                className="bg-white rounded-xl shadow-sm hover:shadow-md transition p-5 text-left border border-slate-100">
                <div className={`${m.c} w-12 h-12 rounded-lg flex items-center justify-center mb-3`}>
                  <I size={24} className="text-white" />
                </div>
                <h3 className="font-semibold text-slate-800">{m.t}</h3>
                <p className="text-xs text-slate-500 mt-1">{m.d}</p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function MenuConductor({ usuario, irA, cerrarSesion, viajes }) {
  const act = viajes.filter((v) => v.estado === "Activo").length;
  const comp = viajes.filter((v) => v.estado === "Completado").length;
  return (
    <div>
      <Header titulo="Panel Conductor" usuario={usuario} cerrarSesion={cerrarSesion} />
      <div className="p-4">
        <h2 className="text-xl font-bold text-slate-800 mb-1">Hola, {usuario.nombre}</h2>
        <p className="text-slate-500 text-sm mb-6">Tus viajes asignados</p>
        <div className="grid grid-cols-2 gap-3 mb-6">
          <div className="bg-orange-100 rounded-xl p-4">
            <Clock className="text-orange-600 mb-2" size={24} />
            <p className="text-2xl font-bold text-orange-700">{act}</p>
            <p className="text-xs text-orange-600">Activos</p>
          </div>
          <div className="bg-green-100 rounded-xl p-4">
            <CheckCircle className="text-green-600 mb-2" size={24} />
            <p className="text-2xl font-bold text-green-700">{comp}</p>
            <p className="text-xs text-green-600">Completados</p>
          </div>
        </div>
        <div className="space-y-3">
          <BtnMenu ic={MapPin} c="bg-orange-500" t="Viajes Activos" d="Ver mis viajes en curso" onClick={() => irA("viajesActivos")} />
          <BtnMenu ic={FileText} c="bg-blue-500" t="Mi Historial" d="Viajes completados" onClick={() => irA("historialViajes")} />
        </div>
      </div>
    </div>
  );
}


// ============================================
// SUBMENÚS
// ============================================

function Submenu({ titulo, ops, usuario, irA, cerrarSesion, volverA }) {
  return (
    <div>
      <Header titulo={titulo} onVolver={() => irA(volverA)} usuario={usuario} cerrarSesion={cerrarSesion} />
      <div className="p-4 space-y-3">
        {ops.map((o, i) => <BtnMenu key={i} ic={o.ic} c={o.c} t={o.t} d={o.d} n={o.n} onClick={() => irA(o.dest)} />)}
      </div>
    </div>
  );
}

function SubmenuCamiones(p) {
  return <Submenu titulo="Camiones" ops={[
    { n: "1.1", t: "Registrar Camión", d: "Agregar nuevo", ic: Plus, c: "bg-blue-500", dest: "registrarCamion" },
    { n: "1.2", t: "Ver Camiones", d: "Listado de flota", ic: List, c: "bg-green-500", dest: "verCamiones" },
  ]} {...p} volverA="menuAdmin" />;
}

function SubmenuClientes(p) {
  return <Submenu titulo="Clientes" ops={[
    { n: "2.1", t: "Registrar Cliente", d: "Agregar nuevo", ic: Plus, c: "bg-green-500", dest: "registrarCliente" },
    { n: "2.2", t: "Ver Clientes", d: "Listado", ic: List, c: "bg-blue-500", dest: "verClientes" },
  ]} {...p} volverA="menuAdmin" />;
}

function SubmenuViajes(p) {
  return <Submenu titulo="Viajes" ops={[
    { n: "3.1", t: "Crear Viaje", d: "Programar nuevo", ic: Plus, c: "bg-orange-500", dest: "crearViaje" },
    { n: "3.2", t: "Viajes Activos", d: "En curso", ic: Clock, c: "bg-blue-500", dest: "viajesActivos" },
    { n: "3.3", t: "Historial", d: "Completados", ic: FileText, c: "bg-slate-500", dest: "historialViajes" },
  ]} {...p} volverA="menuAdmin" />;
}

function SubmenuTesoreria(p) {
  return <Submenu titulo="Tesorería" ops={[
    { n: "4.1", t: "Tickets Abiertos", d: "Sin pagar", ic: Clock, c: "bg-red-500", dest: "ticketsAbiertos" },
    { n: "4.2", t: "Simular Factura", d: "Generar factura", ic: FileText, c: "bg-purple-500", dest: "simularFactura" },
    { n: "4.3", t: "Historial de Pagos", d: "Pagos realizados", ic: CheckCircle, c: "bg-green-500", dest: "historialPagos" },
  ]} {...p} volverA="menuAdmin" />;
}


// ============================================
// FORMULARIO ENTIDAD (Camiones/Clientes)
// ============================================
function FormularioEntidad({ usuario, irA, cerrarSesion, titulo, campos, inicial, onGuardar, volverA, color, textoBoton = "Guardar" }) {
  const [vals, setVals] = useState(() => {
    if (!inicial) return {};
    const base = {};
    campos.forEach((c) => { base[c.key] = inicial[c.key] || ""; });
    return base;
  });
  const [guardando, setGuardando] = useState(false);
  const set = (k, v) => setVals({ ...vals, [k]: v });

  const guardar = async () => {
    if (campos.some((c) => !vals[c.key])) { alert("Completa todos los campos"); return; }
    setGuardando(true);
    try { await onGuardar(vals); }
    catch (e) { alert("Error al guardar: " + e.message); }
    setGuardando(false);
  };

  const colorMap = {
    blue: "bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400",
    green: "bg-green-600 hover:bg-green-700 disabled:bg-green-400",
  };

  return (
    <div>
      <Header titulo={titulo} onVolver={() => irA(volverA)} usuario={usuario} cerrarSesion={cerrarSesion} />
      <div className="p-4">
        <div className="bg-white rounded-xl shadow-sm p-5 space-y-4">
          {campos.map((c) => (
            <Campo key={c.key} label={c.label} valor={vals[c.key] || ""} onChange={(v) => set(c.key, v)} placeholder={c.placeholder} />
          ))}
          <button onClick={guardar} disabled={guardando}
            className={`w-full ${colorMap[color]} text-white font-medium py-3 rounded-lg transition`}>
            {guardando ? "Guardando..." : textoBoton}
          </button>
        </div>
      </div>
    </div>
  );
}


// ============================================
// CAMIONES
// ============================================

function VerCamiones({ usuario, irA, cerrarSesion, camiones, cargando }) {
  return (
    <div>
      <Header titulo="Camiones" onVolver={() => irA("camiones")} usuario={usuario} cerrarSesion={cerrarSesion} />
      <div className="p-4">
        {cargando ? <CargandoDatos /> : camiones.length === 0 ? <Vacio msg="No hay camiones registrados" /> : (
          <>
            <p className="text-sm text-slate-500 mb-3">{camiones.length} camiones</p>
            <div className="space-y-3">
              {camiones.map((c) => (
                <button key={c.id} onClick={() => irA("infoCamion", c)}
                  className="w-full bg-white rounded-xl shadow-sm hover:shadow-md p-4 flex items-center gap-4 border border-slate-100">
                  <div className="bg-blue-100 w-12 h-12 rounded-lg flex items-center justify-center">
                    <Truck size={24} className="text-blue-600" />
                  </div>
                  <div className="text-left flex-1">
                    <h3 className="font-semibold text-slate-800">{c.placa}</h3>
                    <p className="text-xs text-slate-500">{c.marca} {c.modelo}</p>
                  </div>
                  <span className={`text-xs px-2 py-1 rounded-full ${c.estado === "Disponible" ? "bg-green-100 text-green-700" : "bg-orange-100 text-orange-700"}`}>
                    {c.estado}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function InfoCamion({ usuario, irA, cerrarSesion, camion, onEditar, onEliminar }) {
  if (!camion) return null;
  const esAdmin = usuario.rol === "admin";
  return (
    <div>
      <Header titulo="Info Camión" onVolver={() => irA("verCamiones")} usuario={usuario} cerrarSesion={cerrarSesion} />
      <div className="p-4 space-y-4">
        <div className="bg-white rounded-xl shadow-sm p-5">
          <div className="bg-blue-100 w-20 h-20 rounded-xl flex items-center justify-center mb-4 mx-auto">
            <Truck size={40} className="text-blue-600" />
          </div>
          <h2 className="text-xl font-bold text-center text-slate-800 mb-6">{camion.placa}</h2>
          <DatoFila label="Placa" valor={camion.placa} />
          <DatoFila label="Marca" valor={camion.marca} />
          <DatoFila label="Modelo" valor={camion.modelo} />
          <DatoFila label="Capacidad" valor={camion.capacidad} />
          <DatoFila label="Estado" valor={camion.estado} />
          <DatoFila label="ID" valor={camion.id} />
        </div>
        {esAdmin && (
          <div className="grid grid-cols-2 gap-3">
            <BotonAccion icono={Edit} texto="Editar" color="blue" onClick={onEditar} />
            <BotonAccion icono={Trash2} texto="Eliminar" color="red" onClick={onEliminar} />
          </div>
        )}
      </div>
    </div>
  );
}


// ============================================
// CLIENTES
// ============================================

function VerClientes({ usuario, irA, cerrarSesion, clientes, cargando }) {
  return (
    <div>
      <Header titulo="Clientes" onVolver={() => irA("clientes")} usuario={usuario} cerrarSesion={cerrarSesion} />
      <div className="p-4">
        {cargando ? <CargandoDatos /> : clientes.length === 0 ? <Vacio msg="No hay clientes registrados" /> : (
          <>
            <p className="text-sm text-slate-500 mb-3">{clientes.length} clientes</p>
            <div className="space-y-3">
              {clientes.map((c) => (
                <button key={c.id} onClick={() => irA("infoCliente", c)}
                  className="w-full bg-white rounded-xl shadow-sm hover:shadow-md p-4 flex items-center gap-4 border border-slate-100">
                  <div className="bg-green-100 w-12 h-12 rounded-lg flex items-center justify-center">
                    <Users size={24} className="text-green-600" />
                  </div>
                  <div className="text-left flex-1">
                    <h3 className="font-semibold text-slate-800">{c.nombre}</h3>
                    <p className="text-xs text-slate-500">{c.ciudad} · NIT {c.nit}</p>
                  </div>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function InfoCliente({ usuario, irA, cerrarSesion, cliente, onEditar, onEliminar }) {
  if (!cliente) return null;
  const esAdmin = usuario.rol === "admin";
  return (
    <div>
      <Header titulo="Info Cliente" onVolver={() => irA("verClientes")} usuario={usuario} cerrarSesion={cerrarSesion} />
      <div className="p-4 space-y-4">
        <div className="bg-white rounded-xl shadow-sm p-5">
          <div className="bg-green-100 w-20 h-20 rounded-xl flex items-center justify-center mb-4 mx-auto">
            <Users size={40} className="text-green-600" />
          </div>
          <h2 className="text-xl font-bold text-center text-slate-800 mb-6">{cliente.nombre}</h2>
          <DatoFila label="Razón Social" valor={cliente.nombre} />
          <DatoFila label="NIT" valor={cliente.nit} />
          <DatoFila label="Teléfono" valor={cliente.telefono} />
          <DatoFila label="Ciudad" valor={cliente.ciudad} />
          <DatoFila label="ID" valor={cliente.id} />
        </div>
        {esAdmin && (
          <div className="grid grid-cols-2 gap-3">
            <BotonAccion icono={Edit} texto="Editar" color="green" onClick={onEditar} />
            <BotonAccion icono={Trash2} texto="Eliminar" color="red" onClick={onEliminar} />
          </div>
        )}
      </div>
    </div>
  );
}


// ============================================
// VIAJES — Formulario unificado (crear/editar) con conductores
// ============================================

function FormularioViaje({ usuario, irA, cerrarSesion, viaje, clientes, camiones, conductores, onGuardar, titulo, textoBoton, volverA, volverItem }) {
  const [v, setV] = useState({
    cliente: viaje?.cliente || "",
    origen: viaje?.origen || "",
    destino: viaje?.destino || "",
    camion: viaje?.camion || "",
    conductorId: viaje?.conductorId || "",
    conductorNombre: viaje?.conductorNombre || "",
    valor: viaje?.valor || "",
  });
  const [guardando, setGuardando] = useState(false);
  const set = (k, val) => setV({ ...v, [k]: val });

  // Cuando se selecciona un conductor, guardamos su ID y su nombre
  const seleccionarConductor = (uid) => {
    const c = conductores.find((cond) => cond.id === uid);
    setV({ ...v, conductorId: uid, conductorNombre: c ? c.nombre : "" });
  };

  const guardar = async () => {
    if (!v.cliente || !v.origen || !v.destino || !v.camion || !v.conductorId || !v.valor) {
      alert("Completa todos los campos");
      return;
    }
    setGuardando(true);
    try { await onGuardar({ ...v, valor: parseInt(v.valor) }); }
    catch (e) { alert("Error: " + e.message); }
    setGuardando(false);
  };

  // Cuando edita, los camiones disponibles incluyen el actual (aunque esté en viaje)
  // Cuando crea, solo muestra los disponibles
  const camionesParaMostrar = viaje
    ? camiones
    : camiones.filter((c) => c.estado === "Disponible");

  return (
    <div>
      <Header titulo={titulo}
        onVolver={() => volverItem ? irA(volverA, volverItem) : irA(volverA)}
        usuario={usuario} cerrarSesion={cerrarSesion} />
      <div className="p-4">
        <div className="bg-white rounded-xl shadow-sm p-5 space-y-4">
          <Selector label="Cliente" valor={v.cliente} onChange={(val) => set("cliente", val)}
            opciones={clientes.map((c) => ({ val: c.nombre, txt: c.nombre }))} />
          <Campo label="Origen" valor={v.origen} onChange={(val) => set("origen", val)} placeholder="Bogotá" />
          <Campo label="Destino" valor={v.destino} onChange={(val) => set("destino", val)} placeholder="Cali" />
          <Selector label="Camión" valor={v.camion} onChange={(val) => set("camion", val)}
            opciones={camionesParaMostrar.map((c) => ({ val: c.placa, txt: `${c.placa} - ${c.marca}` }))} />

          {/* NUEVO: Selector de conductor (muestra solo conductores activos) */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Conductor</label>
            {conductores.length === 0 ? (
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 text-sm text-yellow-700">
                ⚠️ No hay conductores registrados. Crea uno desde "Usuarios" o pide que se registren.
              </div>
            ) : (
              <select value={v.conductorId} onChange={(e) => seleccionarConductor(e.target.value)}
                className="w-full px-4 py-3 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-blue-500">
                <option value="">Selecciona un conductor...</option>
                {conductores.map((c) => (
                  <option key={c.id} value={c.id}>{c.nombre} ({c.email})</option>
                ))}
              </select>
            )}
          </div>

          <Campo label="Valor (COP)" valor={v.valor} onChange={(val) => set("valor", val)} placeholder="2500000" tipo="number" />
          <button onClick={guardar} disabled={guardando}
            className="w-full bg-orange-600 hover:bg-orange-700 disabled:bg-orange-400 text-white font-medium py-3 rounded-lg transition">
            {guardando ? "Guardando..." : textoBoton}
          </button>
        </div>
      </div>
    </div>
  );
}

function VerViajes({ usuario, irA, cerrarSesion, viajes, titulo, onClickViaje }) {
  const volverA = usuario.rol === "conductor" ? "menuConductor" : "viajes";
  return (
    <div>
      <Header titulo={titulo} onVolver={() => irA(volverA)} usuario={usuario} cerrarSesion={cerrarSesion} />
      <div className="p-4">
        {viajes.length === 0 ? <Vacio msg="No hay viajes" /> : (
          <>
            <p className="text-sm text-slate-500 mb-3">{viajes.length} viajes</p>
            <div className="space-y-3">
              {viajes.map((v) => (
                <button key={v.id} onClick={() => onClickViaje && onClickViaje(v)}
                  className="w-full bg-white rounded-xl shadow-sm hover:shadow-md p-4 border border-slate-100 text-left">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <h3 className="font-semibold text-slate-800">{v.origen} → {v.destino}</h3>
                      <p className="text-xs text-slate-500">{v.cliente}</p>
                    </div>
                    <span className={`text-xs px-2 py-1 rounded-full ${v.estado === "Activo" ? "bg-orange-100 text-orange-700" : "bg-green-100 text-green-700"}`}>
                      {v.estado}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 mt-3 pt-3 border-t border-slate-100">
                    <div><Calendar size={12} className="inline mr-1" />{v.fecha}</div>
                    <div><Truck size={12} className="inline mr-1" />{v.camion}</div>
                    <div><User size={12} className="inline mr-1" />{v.conductorNombre || v.conductor || "Sin asignar"}</div>
                    <div className="font-semibold text-slate-800">${(v.valor || 0).toLocaleString()}</div>
                  </div>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function InfoViaje({ usuario, irA, cerrarSesion, viaje, onEditar, onEliminar, onCompletar, onPagar }) {
  if (!viaje) return null;
  const esAdmin = usuario.rol === "admin";
  const esConductor = usuario.rol === "conductor";
  // Un conductor puede completar su viaje si es el asignado
  const esMiViaje = esConductor && viaje.conductorId === usuario.id;

  const volverA = viaje.estado === "Activo" ? "viajesActivos" : "historialViajes";

  return (
    <div>
      <Header titulo="Info Viaje" onVolver={() => irA(volverA)} usuario={usuario} cerrarSesion={cerrarSesion} />
      <div className="p-4 space-y-4">
        <div className="bg-white rounded-xl shadow-sm p-5">
          <div className="bg-orange-100 w-20 h-20 rounded-xl flex items-center justify-center mb-4 mx-auto">
            <MapPin size={40} className="text-orange-600" />
          </div>
          <h2 className="text-xl font-bold text-center text-slate-800 mb-1">{viaje.origen} → {viaje.destino}</h2>
          <p className="text-center text-slate-500 text-sm mb-6">{viaje.cliente}</p>
          <DatoFila label="Cliente" valor={viaje.cliente} />
          <DatoFila label="Camión" valor={viaje.camion} />
          <DatoFila label="Conductor" valor={viaje.conductorNombre || viaje.conductor || "Sin asignar"} />
          <DatoFila label="Fecha" valor={viaje.fecha} />
          <DatoFila label="Valor" valor={`$${(viaje.valor || 0).toLocaleString()}`} />
          <DatoFila label="Estado" valor={viaje.estado} />
          {esAdmin && <DatoFila label="Pagado" valor={viaje.pagado ? "Sí" : "No"} />}
        </div>

        {/* Conductor: solo puede completar si es SU viaje y está activo */}
        {esMiViaje && viaje.estado === "Activo" && (
          <BotonAccion icono={Flag} texto="Completar mi viaje" color="green" onClick={onCompletar} full />
        )}

        {/* Admin: todas las acciones */}
        {esAdmin && (
          <div className="space-y-3">
            {viaje.estado === "Activo" && (
              <BotonAccion icono={Flag} texto="Marcar como Completado" color="green" onClick={onCompletar} full />
            )}
            {!viaje.pagado && (
              <BotonAccion icono={Dollar} texto="Marcar como Pagado" color="purple" onClick={onPagar} full />
            )}
            <div className="grid grid-cols-2 gap-3">
              <BotonAccion icono={Edit} texto="Editar" color="blue" onClick={onEditar} />
              <BotonAccion icono={Trash2} texto="Eliminar" color="red" onClick={onEliminar} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}


// ============================================
// TESORERÍA
// ============================================

function TicketsAbiertos({ usuario, irA, cerrarSesion, viajes, onPagar }) {
  const total = viajes.reduce((s, v) => s + (v.valor || 0), 0);
  return (
    <div>
      <Header titulo="Tickets Abiertos" onVolver={() => irA("tesoreria")} usuario={usuario} cerrarSesion={cerrarSesion} />
      <div className="p-4">
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-4">
          <p className="text-xs text-red-600 mb-1">Total por cobrar</p>
          <p className="text-2xl font-bold text-red-700">${total.toLocaleString()}</p>
          <p className="text-xs text-red-600 mt-1">{viajes.length} sin pagar</p>
        </div>
        {viajes.length === 0 ? <Vacio msg="¡Todo al día!" /> : (
          <div className="space-y-3">
            {viajes.map((v) => (
              <div key={v.id} className="bg-white rounded-xl shadow-sm p-4 border-l-4 border-red-400">
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <h3 className="font-semibold text-slate-800">{v.cliente}</h3>
                    <p className="text-xs text-slate-500">{v.origen} → {v.destino}</p>
                    <p className="text-xs text-slate-500 mt-1">
                      {v.fecha} · Conductor: {v.conductorNombre || v.conductor || "—"}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-red-600">${(v.valor || 0).toLocaleString()}</p>
                    <span className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded-full">Pendiente</span>
                  </div>
                </div>
                <button onClick={() => onPagar(v.id)}
                  className="w-full bg-green-600 hover:bg-green-700 text-white text-sm py-2 rounded-lg flex items-center justify-center gap-2">
                  <CheckCircle size={16} /> Marcar como Pagado
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function SimularFactura({ usuario, irA, cerrarSesion, viajes }) {
  const [sel, setSel] = useState(null);
  if (sel) {
    const sub = sel.valor || 0, iva = sub * 0.19, tot = sub + iva;
    return (
      <div>
        <Header titulo="Factura" onVolver={() => setSel(null)} usuario={usuario} cerrarSesion={cerrarSesion} />
        <div className="p-4">
          <div className="bg-white rounded-xl shadow-sm p-6">
            <div className="text-center mb-6 pb-4 border-b border-slate-200">
              <FileText size={40} className="mx-auto text-purple-600 mb-2" />
              <h2 className="text-lg font-bold text-slate-800">FACTURA</h2>
              <p className="text-xs text-slate-400">{new Date().toLocaleDateString()} · ID: {sel.id.slice(0, 8)}</p>
            </div>
            <div className="mb-3">
              <p className="text-xs text-slate-500">CLIENTE</p>
              <p className="font-semibold">{sel.cliente}</p>
            </div>
            <div className="bg-slate-50 rounded-lg p-3 mb-4 text-sm">
              <p className="text-xs text-slate-500 mb-1">SERVICIO</p>
              <p>Transporte: {sel.origen} → {sel.destino}</p>
              <p className="text-xs text-slate-600">Camión: {sel.camion}</p>
            </div>
            <div className="space-y-2 pt-3 border-t">
              <FilaValor l="Subtotal" v={sub} />
              <FilaValor l="IVA (19%)" v={Math.round(iva)} />
              <div className="flex justify-between text-lg font-bold pt-2 border-t">
                <span>TOTAL</span>
                <span className="text-purple-600">${Math.round(tot).toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div>
      <Header titulo="Simular Factura" onVolver={() => irA("tesoreria")} usuario={usuario} cerrarSesion={cerrarSesion} />
      <div className="p-4">
        <p className="text-sm text-slate-500 mb-3">Selecciona un viaje</p>
        {viajes.length === 0 ? <Vacio msg="No hay viajes pendientes" /> : (
          <div className="space-y-3">
            {viajes.map((v) => (
              <button key={v.id} onClick={() => setSel(v)}
                className="w-full bg-white rounded-xl shadow-sm hover:shadow-md p-4 text-left border border-slate-100">
                <div className="flex justify-between">
                  <div>
                    <h3 className="font-semibold text-slate-800">{v.cliente}</h3>
                    <p className="text-xs text-slate-500">{v.origen} → {v.destino}</p>
                  </div>
                  <p className="font-bold text-purple-600">${(v.valor || 0).toLocaleString()}</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function HistorialPagos({ usuario, irA, cerrarSesion, viajes }) {
  const total = viajes.reduce((s, v) => s + (v.valor || 0), 0);
  return (
    <div>
      <Header titulo="Historial de Pagos" onVolver={() => irA("tesoreria")} usuario={usuario} cerrarSesion={cerrarSesion} />
      <div className="p-4">
        <div className="bg-green-50 border border-green-200 rounded-xl p-4 mb-4">
          <p className="text-xs text-green-600 mb-1">Total cobrado</p>
          <p className="text-2xl font-bold text-green-700">${total.toLocaleString()}</p>
          <p className="text-xs text-green-600 mt-1">{viajes.length} pagos</p>
        </div>
        {viajes.length === 0 ? <Vacio msg="No hay pagos registrados" /> : (
          <div className="space-y-3">
            {viajes.map((v) => (
              <div key={v.id} className="bg-white rounded-xl shadow-sm p-4 border-l-4 border-green-400">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-semibold text-slate-800">{v.cliente}</h3>
                    <p className="text-xs text-slate-500">{v.origen} → {v.destino}</p>
                    <p className="text-xs text-slate-500 mt-1">{v.fecha}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-green-600">${(v.valor || 0).toLocaleString()}</p>
                    <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded-full">Pagado</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}


// ============================================
// GESTIÓN USUARIOS
// ============================================
function GestionUsuarios({ usuario, irA, cerrarSesion, usuarios, onToggle }) {
  return (
    <div>
      <Header titulo="Usuarios" onVolver={() => irA("menuAdmin")} usuario={usuario} cerrarSesion={cerrarSesion} />
      <div className="p-4">
        <p className="text-sm text-slate-500 mb-3">{usuarios.length} usuarios registrados</p>
        {usuarios.length === 0 ? <Vacio msg="No hay usuarios" /> : (
          <div className="space-y-3">
            {usuarios.map((u) => {
              const activo = u.activo !== false;
              return (
                <div key={u.id} className="bg-white rounded-xl shadow-sm p-4 border border-slate-100">
                  <div className="flex justify-between items-start mb-3">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${activo ? "bg-blue-100" : "bg-slate-100"}`}>
                        <User size={20} className={activo ? "text-blue-600" : "text-slate-400"} />
                      </div>
                      <div>
                        <h3 className="font-semibold text-slate-800">{u.nombre}</h3>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </div>
                    </div>
                    <span className={`text-xs px-2 py-1 rounded-full ${u.rol === "admin" ? "bg-purple-100 text-purple-700" : "bg-blue-100 text-blue-700"}`}>
                      {u.rol}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                    <span className={`text-xs ${activo ? "text-green-600" : "text-red-600"}`}>
                      ● {activo ? "Activo" : "Desactivado"}
                    </span>
                    {u.email !== usuario.email && (
                      <button onClick={() => onToggle(u.id, u.activo)}
                        className={`text-xs px-3 py-1 rounded-lg flex items-center gap-1 ${activo ? "bg-red-100 text-red-700 hover:bg-red-200" : "bg-green-100 text-green-700 hover:bg-green-200"}`}>
                        {activo ? <><UserX size={14} /> Desactivar</> : <><UserCheck size={14} /> Activar</>}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}


// ============================================
// COMPONENTES REUTILIZABLES
// ============================================

function Header({ titulo, onVolver, usuario, cerrarSesion }) {
  return (
    <div className="bg-blue-600 text-white p-4 shadow-md">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          {onVolver && <button onClick={onVolver} className="hover:bg-blue-700 p-1 rounded"><ArrowLeft size={24} /></button>}
          <h1 className="text-lg font-semibold">{titulo}</h1>
        </div>
        <div className="flex items-center gap-2 text-sm">
          {usuario && <span className="text-xs bg-blue-500 px-2 py-1 rounded-full">{usuario.rol}</span>}
          {cerrarSesion && <button onClick={cerrarSesion} className="hover:bg-blue-700 p-2 rounded"><LogOut size={20} /></button>}
        </div>
      </div>
    </div>
  );
}

function BtnMenu({ ic: Ic, c, t, d, n, onClick }) {
  return (
    <button onClick={onClick} className="w-full bg-white rounded-xl shadow-sm hover:shadow-md p-4 flex items-center gap-4 border border-slate-100">
      <div className={`${c} w-12 h-12 rounded-lg flex items-center justify-center`}><Ic size={24} className="text-white" /></div>
      <div className="text-left flex-1">
        {n && <p className="text-xs text-slate-400">{n}</p>}
        <h3 className="font-semibold text-slate-800">{t}</h3>
        <p className="text-xs text-slate-500">{d}</p>
      </div>
    </button>
  );
}

function BotonAccion({ icono: Ic, texto, color, onClick, full }) {
  const colores = {
    blue: "bg-blue-600 hover:bg-blue-700",
    red: "bg-red-600 hover:bg-red-700",
    green: "bg-green-600 hover:bg-green-700",
    purple: "bg-purple-600 hover:bg-purple-700",
    orange: "bg-orange-600 hover:bg-orange-700",
  };
  return (
    <button onClick={onClick}
      className={`${colores[color]} text-white font-medium py-3 rounded-lg transition flex items-center justify-center gap-2 ${full ? "w-full" : ""}`}>
      <Ic size={18} /> {texto}
    </button>
  );
}

function Campo({ label, valor, onChange, placeholder, tipo = "text", icono: Ic }) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-2">
        {Ic && <Ic size={16} className="inline mr-1" />}{label}
      </label>
      <input type={tipo} value={valor} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        className="w-full px-4 py-3 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent" />
    </div>
  );
}

function Selector({ label, valor, onChange, opciones }) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-2">{label}</label>
      <select value={valor} onChange={(e) => onChange(e.target.value)}
        className="w-full px-4 py-3 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-blue-500">
        <option value="">Selecciona...</option>
        {opciones.map((o, i) => <option key={i} value={o.val}>{o.txt}</option>)}
      </select>
    </div>
  );
}

function DatoFila({ label, valor }) {
  return (
    <div className="flex justify-between py-3 border-b border-slate-100 last:border-0">
      <span className="text-sm text-slate-500">{label}</span>
      <span className="text-sm font-medium text-slate-800 text-right max-w-48 break-all">{valor}</span>
    </div>
  );
}

function FilaValor({ l, v }) {
  return <div className="flex justify-between text-sm"><span className="text-slate-600">{l}</span><span>${v.toLocaleString()}</span></div>;
}

function MsgError({ texto }) {
  return (
    <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-4 flex items-center gap-2">
      <AlertCircle size={16} className="text-red-500 shrink-0" />
      <p className="text-sm text-red-600">{texto}</p>
    </div>
  );
}

function CargandoDatos() {
  return (
    <div className="flex items-center justify-center py-12">
      <Loader size={32} className="animate-spin text-blue-500" />
      <p className="text-slate-500 ml-3">Cargando...</p>
    </div>
  );
}

function Vacio({ msg }) {
  return (
    <div className="bg-white rounded-xl p-8 text-center">
      <Package size={48} className="mx-auto text-slate-300 mb-3" />
      <p className="text-slate-500">{msg}</p>
    </div>
  );
}