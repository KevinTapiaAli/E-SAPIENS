# language: es
Característica: RF-07 · Ayuda contextual por perfil
  Como usuario de un portal,
  quiero preguntar con mis propias palabras cómo realizar una tarea,
  para llegar a la pantalla correcta sin conocer el menú.

  Escenario: Ayuda reconoce una consulta con errores de escritura
    Dado un estudiante en su portal
    Cuando pregunta "como veo mi prógreso"
    Entonces Ayuda responde con los pasos y el enlace a su progreso

  Escenario: Ayuda recibe una consulta desconocida
    Dado un estudiante en su portal
    Cuando pregunta "¿Cuál es el clima en la luna?"
    Entonces Ayuda no propone ningún destino
    Y responde "Prueba con una acción más concreta o elige una de las preguntas de esta sección."

  Escenario: Un director académico pregunta en el área de pagos
    Dado un director académico sin autoridad financiera
    Cuando abre Ayuda en /portal/administrador/pagos
    Entonces ninguna respuesta enlaza a la gestión de pagos
