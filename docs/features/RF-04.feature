# language: es
Característica: RF-04 · Solicitudes, compras y comprobantes de pago
  Como estudiante,
  quiero solicitar una materia, comprar su plan y enviar el comprobante de pago,
  para obtener acceso cuando la institución confirme el pago.

  Escenario: El estudiante envía el comprobante de su orden
    Dada una orden pendiente del estudiante
    Cuando envía un comprobante PDF de hasta 1 MB con su referencia de transferencia
    Entonces el pago queda pendiente de revisión
    Y repetir el mismo envío devuelve el mismo pago

  Escenario: El estudiante reenvía una solicitud rechazada
    Dada una solicitud rechazada para una materia publicada sin matrícula
    Cuando el estudiante vuelve a solicitarla
    Entonces la solicitud conserva su identificador e incrementa el intento
    Y la decisión anterior permanece en el historial

  Escenario: El comprobante no coincide con el formato declarado
    Dada una orden pendiente del estudiante
    Cuando envía un archivo declarado como PDF que no empieza con la firma "%PDF-"
    Entonces el servidor responde 400
    Y el detalle es "El archivo no coincide con el formato declarado."

  Escenario: El estudiante envía un comprobante para una orden ajena
    Dada una orden que pertenece a otro estudiante
    Cuando envía un comprobante para esa orden
    Entonces el servidor responde 404

  Escenario: La revisión apunta a un intento obsoleto
    Dada una solicitud reenviada con un intento nuevo
    Cuando el docente revisa el intento anterior
    Entonces el servidor responde 409
