# language: es
Característica: RF-03 · Jerarquía administrativa y finanzas
  Como administrador general,
  quiero ser el único perfil que designa directores académicos y gestiona finanzas,
  para separar la autoridad académica de la financiera.

  Escenario: El administrador general gestiona finanzas
    Dado un administrador general con el permiso "commerce.manage"
    Cuando descarga el comprobante de un pago por revisar
    Entonces el servidor entrega el archivo

  Escenario: Un director académico intenta operar finanzas
    Dado un director académico autenticado que conserva un permiso financiero obsoleto
    Cuando descarga un comprobante o intenta confirmar una transferencia
    Entonces el servidor responde 403

  Escenario: Un director académico intenta dar de alta a otro director
    Dado un director académico autenticado
    Cuando intenta crear una cuenta con perfil de director académico
    Entonces el servidor responde 403
    Y no se abre ninguna transacción en la base de datos
