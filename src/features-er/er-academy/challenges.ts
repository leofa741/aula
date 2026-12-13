import type { Challenge } from './types';

export const ER_CHALLENGES: Challenge[] = [
  {
    id: 'biblioteca', level: 1, title: 'La biblioteca (uno a muchos)',
    story: 'La biblioteca guarda los datos de sus socios (nombre y correo) y de sus libros (título y autor). Cada vez que un socio se lleva un libro se registra un préstamo con la fecha. Un socio puede hacer muchos préstamos, y un libro se presta muchas veces a lo largo del tiempo.',
    learn: ['Qué es una entidad y qué es un atributo', 'Para qué sirve la clave primaria', 'La relación uno a muchos y cómo nace la clave foránea'],
    hints: [
      'Cada "cosa" de la que hay que guardar datos es una entidad (una tabla). Buscá los sustantivos importantes de la historia.',
      'Todas las tablas necesitan una clave primaria (PK): un atributo que identifica cada fila sin repetirse. Marcala con "PK".',
      'El préstamo no es "un libro" ni "un socio": es un hecho con fecha que los une. Por eso es su propia entidad.',
      'Para unir dos entidades usá una relación. Después elegí cuántos hay de cada lado.',
    ],
    entities: [
      { id: 'socio', label: 'Socio', aliases: ['socio', 'lector', 'miembro'], hint: 'Falta la entidad de las personas que se llevan libros.', attrs: [
        { id: 'nombre', aliases: ['nombre', 'nombre completo'], hint: 'Al socio le falta su nombre.' }, { id: 'email', aliases: ['email', 'correo', 'mail', 'correo electronico'], hint: 'Al socio le falta el correo.' }] },
      { id: 'libro', label: 'Libro', aliases: ['libro', 'ejemplar'], hint: 'Falta la entidad de lo que se presta.', attrs: [
        { id: 'titulo', aliases: ['titulo', 'nombre'], hint: 'Al libro le falta el título.' }, { id: 'autor', aliases: ['autor', 'escritor'], hint: 'Al libro le falta el autor.' }] },
      { id: 'prestamo', label: 'Prestamo', aliases: ['prestamo', 'prestamos', 'alquiler'], hint: 'Falta lo que registra cada vez que un socio se lleva un libro.', attrs: [
        { id: 'fecha', aliases: ['fecha', 'fecha prestamo', 'fecha de prestamo', 'fechaprestamo'], hint: 'Al préstamo le falta la fecha.' }] },
    ],
    relationships: [
      { from: 'socio', to: 'prestamo', fromCard: '1', toCard: '0..*', reading: 'Un socio puede hacer muchos préstamos (o ninguno todavía), pero cada préstamo es de un solo socio.', hint: 'Unir Socio con Préstamo: un socio, muchos préstamos.' },
      { from: 'libro', to: 'prestamo', fromCard: '1', toCard: '0..*', reading: 'Un libro se presta muchas veces, pero cada préstamo es de un solo libro.', hint: 'Unir Libro con Préstamo: un libro, muchos préstamos.' },
    ],
    lesson: 'La relación uno a muchos se resuelve poniendo en la tabla del lado "muchos" una clave foránea que apunta al lado "uno".',
  },
  {
    id: 'escuela', level: 2, title: 'La escuela (muchos a muchos)',
    story: 'Una escuela guarda alumnos (nombre y legajo) y cursos (nombre y año). Un alumno puede cursar varios cursos y cada curso tiene varios alumnos. Cada curso lo dicta un solo profesor, y un profesor puede dictar varios cursos. De los profesores se guarda el nombre.',
    learn: ['Por qué una relación muchos a muchos necesita una tabla intermedia', 'Cómo distinguir uno a muchos de muchos a muchos', 'Cómo se lee la cardinalidad en cada extremo'],
    hints: [
      'Hay tres entidades principales: las personas que estudian, lo que cursan y quien enseña.',
      'Preguntate de cada lado: "¿un alumno puede tener varios cursos?" y "¿un curso puede tener varios alumnos?". Si las dos respuestas son sí, es muchos a muchos.',
      'Cuando una relación es muchos a muchos, no la resuelvas vos: dibujala así y mirá cómo se convierte en tabla al final.',
    ],
    entities: [
      { id: 'alumno', label: 'Alumno', aliases: ['alumno', 'estudiante'], hint: 'Falta la entidad de quienes estudian.', attrs: [
        { id: 'nombre', aliases: ['nombre', 'nombre completo'], hint: 'Al alumno le falta el nombre.' }, { id: 'legajo', aliases: ['legajo', 'matricula', 'numero de legajo'], hint: 'Al alumno le falta su legajo.' }] },
      { id: 'curso', label: 'Curso', aliases: ['curso', 'materia', 'asignatura'], hint: 'Falta la entidad de lo que se cursa.', attrs: [
        { id: 'nombre', aliases: ['nombre', 'titulo'], hint: 'Al curso le falta el nombre.' }, { id: 'anio', aliases: ['anio', 'ano', 'ano lectivo', 'año'], hint: 'Al curso le falta el año.' }] },
      { id: 'profesor', label: 'Profesor', aliases: ['profesor', 'docente', 'maestro'], hint: 'Falta la entidad de quien dicta los cursos.', attrs: [
        { id: 'nombre', aliases: ['nombre', 'nombre completo'], hint: 'Al profesor le falta el nombre.' }] },
    ],
    relationships: [
      { from: 'alumno', to: 'curso', fromCard: '0..*', toCard: '0..*', reading: 'Un alumno cursa muchos cursos y un curso tiene muchos alumnos: muchos a muchos.', hint: 'Unir Alumno con Curso: de los dos lados hay "muchos".' },
      { from: 'profesor', to: 'curso', fromCard: '1', toCard: '0..*', reading: 'Un profesor dicta muchos cursos, pero cada curso lo dicta un solo profesor.', hint: 'Unir Profesor con Curso: un profesor, muchos cursos.' },
    ],
    lesson: 'Una relación muchos a muchos no cabe en una sola columna: la base de datos crea una tabla intermedia con las claves de las dos entidades.',
  },
  {
    id: 'tienda', level: 3, title: 'La tienda (tabla de detalle)',
    story: 'Una tienda guarda sus clientes (nombre y correo) y sus productos (nombre y precio). Un cliente hace muchos pedidos; cada pedido tiene una fecha. Un pedido incluye varios productos, y de cada producto en el pedido hay que guardar la cantidad. Un mismo producto aparece en muchos pedidos.',
    learn: ['Cuándo una relación muchos a muchos tiene datos propios', 'La entidad de detalle (línea de pedido)', 'Cardinalidades obligatorias (1..*)'],
    hints: [
      'La cantidad no pertenece al pedido ni al producto: depende de los dos. Cuando una relación muchos a muchos tiene datos propios, conviene hacerla una entidad.',
      'Esa entidad de detalle se relaciona uno a muchos con el pedido y uno a muchos con el producto.',
      'Un pedido sin productos no tiene sentido: del lado del detalle es obligatorio tener al menos uno.',
    ],
    entities: [
      { id: 'cliente', label: 'Cliente', aliases: ['cliente', 'comprador'], hint: 'Falta la entidad de quien compra.', attrs: [
        { id: 'nombre', aliases: ['nombre', 'nombre completo'], hint: 'Al cliente le falta el nombre.' }, { id: 'email', aliases: ['email', 'correo', 'mail'], hint: 'Al cliente le falta el correo.' }] },
      { id: 'producto', label: 'Producto', aliases: ['producto', 'articulo'], hint: 'Falta la entidad de lo que se vende.', attrs: [
        { id: 'nombre', aliases: ['nombre', 'descripcion'], hint: 'Al producto le falta el nombre.' }, { id: 'precio', aliases: ['precio', 'precio unitario'], hint: 'Al producto le falta el precio.' }] },
      { id: 'pedido', label: 'Pedido', aliases: ['pedido', 'orden', 'compra'], hint: 'Falta la entidad de cada compra.', attrs: [
        { id: 'fecha', aliases: ['fecha', 'fecha pedido', 'fecha de pedido'], hint: 'Al pedido le falta la fecha.' }] },
      { id: 'detalle', label: 'DetallePedido', aliases: ['detalle pedido', 'detalle', 'linea pedido', 'linea de pedido', 'item pedido', 'item'], hint: 'Falta la entidad que guarda cuántas unidades de cada producto lleva un pedido.', attrs: [
        { id: 'cantidad', aliases: ['cantidad', 'unidades'], hint: 'Al detalle le falta la cantidad.' }] },
    ],
    relationships: [
      { from: 'cliente', to: 'pedido', fromCard: '1', toCard: '0..*', reading: 'Un cliente hace muchos pedidos; cada pedido es de un solo cliente.', hint: 'Unir Cliente con Pedido: un cliente, muchos pedidos.' },
      { from: 'pedido', to: 'detalle', fromCard: '1', toCard: '1..*', reading: 'Un pedido tiene al menos un detalle (si no, no es un pedido); cada detalle es de un solo pedido.', hint: 'Unir Pedido con el detalle: un pedido, uno o más detalles.' },
      { from: 'producto', to: 'detalle', fromCard: '1', toCard: '0..*', reading: 'Un producto aparece en muchos detalles; cada detalle es de un solo producto.', hint: 'Unir Producto con el detalle: un producto, muchos detalles.' },
    ],
    lesson: 'Si una relación muchos a muchos tiene datos propios (como la cantidad), se convierte en una entidad con dos relaciones uno a muchos.',
  },
];

export const getErChallenge = (id: string | null) => ER_CHALLENGES.find((c) => c.id === id) ?? null;
