# Rediseño total · Costa de cristal
- [x] Materiales y luz de día, tarde y noche; sustituido el acabado grunge.
- [x] Las 12 frutas con ilustraciones realistas comprimidas, vasos con cristal/hielo/condensación y líquido animado, logo e iconos.
- [x] Bandejas de cristal/madera/pizarra y recetas de fruta, actual grande y siguientes discretas.
- [x] HUD compartido local/CPU/online con medallones de fruta y giro visible solo en móvil/táctil.
- [x] Menús, acceso, tutorial y laboratorio con la misma dirección; conservados escenarios y reglas.
- [x] Comprobaciones de fases, materiales, tamaños, recorrido local/CPU, ajustes, acceso, registro, contraseña, reglas y tutorial; 11 pruebas pasan.

Comprobado sin recortes ni scroll: partida/ajustes local-CPU en 1560×1221, 390×844, 360×640, 320×568, 667×375 y 524×447; laboratorio también en 1280×1800, 844×390, 768×1024 y 1024×768. Giro oculto en escritorio y visible en móvil; el tablero no cambia de posición al girar.
No comprobado en esta entrega: partida online real entre dos cuentas, mando físico, instalación real ni sesión offline de la nueva versión publicada. Online comparte la distribución comprobada, sin cambios de sus reglas ni sincronización; los nuevos recursos se añaden a la caché multimedia existente y requieren publicar para probarse sin conexión.

# Ajustes tras el rediseño
- [x] Vaso de una sola pieza con pajita dentro y fruta clavada en el borde.
- [x] Brindis final solo con los vasos, más largo y pausado (local y online).
- [x] Nueva transición Sunshine → Golden Hour (local y online).
- [x] Cabecera con la fase grande y centrada.
No comprobado: brindis y cambio de fase en una partida online real entre dos cuentas.

# Revisión de verano · Frutiger Aero
- [x] Frutas húmedas, brillantes y veraniegas y las tres especiales realistas.
- [x] Vaso realista único con pajita de papel a rayas del color de la fruta.
- [x] Cabecera con nombre flotante y luz natural, sin cápsula ni números.
- [x] Sol y fondo al mismo tiempo; después nombre y aviso temporal abajo.
- [x] Comprobados tamaños 1280×1800, 1560×1221, 393×852, 320×568 y 667×375 sin scroll; cambio de fase local/Rainbow, secuencia de nombre y aviso, brindis solo vasos y reinicio. Las 11 pruebas pasan.
No comprobado: partida online real entre dos cuentas ni la copia sin conexión tras publicar.

# Correcciones del online
- [x] Emparejador: todas las frutas, peticiones limitadas y errores claros.
- [x] Opciones compartidas sin reinicio y preferencias independientes.
- [x] Sombra del rival animada y con rotación.
- [x] Efectos de línea y multilínea para ambos jugadores; aviso cristal también local.
- [x] Continuar con nombre del rival tras «Pulsa para continuar»; Sí reanuda, No abandona.
- [x] Pruebas de reglas y comprobación visual.

Comprobado: recorrido online con respuestas y socket simulados, reconexión personalizada sin presentación, multilínea propia y del rival, sombra Bubble/rotación/posición inválida, opciones y confirmación en 1280×1800, 393×852 y 667×375 sin scroll. Multilínea local comprobada con estado de prueba preparado en el navegador. Reglas cubiertas por pruebas de frutas, cola, snapshots y abandono autorizado/idempotente.
No comprobado: partida online real entre dos cuentas (no se autorizó crear el segundo jugador temporal), conexión de red real entre dispositivos ni copia publicada/offline actualizada.

# Seguridad online · GDD v3 y ajustes finales
- [ ] Aplicar la migración de solo lectura, cola atómica, versión separada, presencia y cierres únicos (espera créditos de Cloud para reactivar).
- [ ] Servidor: validación de intenciones, fruta/aceptación con versión, reloj SQL, cierre y desconexión.
- [ ] Cliente: eliminar escritura de partidas/estadísticas y usar las funciones autenticadas; ignorar initializing y respetar cancelación en carrera.
- [ ] Pruebas unitarias y SQL de permisos, concurrencia, presencia y estadísticas en base local.
- [ ] Verificación mínima del recorrido online en el navegador y compilación.
- [ ] Verificar en Lovable Cloud y entre dos jugadores reales (espera reactivar y aplicar la migración).
