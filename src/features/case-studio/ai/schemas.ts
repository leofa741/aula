/** JSON Schema de las herramientas que Claude debe rellenar (salida estructurada). */
const str = (description: string) => ({ type: 'string', description });
const strList = (description: string) => ({ type: 'array', items: { type: 'string' }, description });
const flow = {
  type: 'object',
  properties: { name: str('Nombre del flujo, p. ej. «Cupón inválido»'), steps: strList('Pasos, uno por elemento, cada uno empezando por el sujeto (El sistema… / El <actor>…)') },
  required: ['name', 'steps'],
};

export const ANALYSIS_TOOL = {
  name: 'registrar_analisis',
  description: 'Registra el análisis del proyecto: actores, casos de uso con su documentación, requisitos y entidades del dominio.',
  input_schema: {
    type: 'object',
    properties: {
      projectName: str('Nombre corto del proyecto'),
      description: str('Descripción del proyecto en 2-4 oraciones'),
      actors: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: str('Nombre del actor en singular (Estudiante, Administrador, Pasarela de pagos)'),
            description: str('Rol y responsabilidades'),
            type: { type: 'string', enum: ['primario', 'secundario', 'sistema externo'] },
          },
          required: ['name', 'description', 'type'],
        },
      },
      useCases: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            key: str('Identificador corto único, p. ej. CU01'),
            name: str('Verbo en infinitivo + objeto (Inscribirse a un curso)'),
            description: str('Objetivo del caso de uso'),
            actors: strList('Nombres EXACTOS de los actores de la lista de actores que participan'),
            priority: { type: 'string', enum: ['Baja', 'Media', 'Alta'] },
            preconditions: strList('Precondiciones'),
            postconditions: strList('Postcondiciones'),
            basicFlow: strList('Flujo básico; cada paso empieza por el sujeto: «El estudiante…» o «El sistema…», alternando actor y sistema'),
            alternativeFlows: { type: 'array', items: flow },
            exceptionFlows: { type: 'array', items: flow },
            includes: strList('Claves (key) de casos de uso que este incluye siempre'),
            extends: { type: 'array', items: { type: 'object', properties: { key: str('Clave del caso de uso que este extiende'), condition: str('Condición de la extensión') }, required: ['key', 'condition'] }, description: 'Casos de uso base que este extiende' },
            entities: strList('Entidades del dominio (sustantivos en singular, PascalCase sin espacios) que este caso de uso crea, lee o modifica'),
          },
          required: ['key', 'name', 'description', 'actors', 'priority', 'preconditions', 'postconditions', 'basicFlow', 'alternativeFlows', 'exceptionFlows', 'includes', 'extends', 'entities'],
        },
      },
      requirements: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            kind: { type: 'string', enum: ['functional', 'non-functional'] },
            category: str('Solo no funcionales: Rendimiento, Seguridad, Usabilidad, Disponibilidad, Fiabilidad, Mantenibilidad, Portabilidad, Escalabilidad, Accesibilidad, Legal u Otro'),
            title: str('Título breve'),
            description: str('Redacción verificable: «El sistema debe…»'),
            priority: { type: 'string', enum: ['Baja', 'Media', 'Alta'] },
            acceptanceCriteria: strList('Criterios de aceptación medibles'),
            useCaseKeys: strList('Claves de los casos de uso que lo cubren'),
          },
          required: ['kind', 'category', 'title', 'description', 'priority', 'acceptanceCriteria', 'useCaseKeys'],
        },
      },
      entities: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: str('Nombre de la entidad (PascalCase, singular, sin espacios)'),
            description: str('Qué representa'),
            attributes: { type: 'array', items: { type: 'object', properties: { name: str('camelCase'), type: { type: 'string', enum: ['string', 'text', 'int', 'long', 'decimal', 'boolean', 'date', 'datetime', 'uuid'] } }, required: ['name', 'type'] } },
          },
          required: ['name', 'description', 'attributes'],
        },
      },
    },
    required: ['projectName', 'description', 'actors', 'useCases', 'requirements', 'entities'],
  },
};

export const ER_TOOL = {
  name: 'registrar_modelo_de_datos',
  description: 'Registra el modelo entidad-relación de la base de datos del proyecto.',
  input_schema: {
    type: 'object',
    properties: {
      entities: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: str('Nombre de la entidad (singular, PascalCase, sin espacios), igual al de las entidades del análisis cuando existan'),
            description: str('Qué representa'),
            attributes: {
              type: 'array',
              description: 'Solo columnas propias. NO incluyas claves foráneas: se derivan de las relaciones.',
              items: {
                type: 'object',
                properties: {
                  name: str('camelCase'),
                  type: { type: 'string', enum: ['string', 'text', 'int', 'long', 'decimal', 'float', 'double', 'boolean', 'date', 'datetime', 'uuid', 'json'] },
                  pk: { type: 'boolean', description: 'Clave primaria' },
                  nullable: { type: 'boolean' },
                  unique: { type: 'boolean' },
                  description: str('Significado del campo'),
                },
                required: ['name', 'type', 'pk', 'nullable', 'unique', 'description'],
              },
            },
          },
          required: ['name', 'description', 'attributes'],
        },
      },
      relationships: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            from: str('Nombre de la entidad de origen'),
            to: str('Nombre de la entidad de destino'),
            fromCard: { type: 'string', enum: ['1', '0..1', '1..*', '0..*'], description: 'Cuántas instancias de `from` por cada instancia de `to`' },
            toCard: { type: 'string', enum: ['1', '0..1', '1..*', '0..*'], description: 'Cuántas instancias de `to` por cada instancia de `from`' },
            label: str('Verbo breve: «realiza», «contiene»'),
            identifying: { type: 'boolean', description: 'true si el hijo no existe sin el padre (composición)' },
          },
          required: ['from', 'to', 'fromCard', 'toCard', 'label', 'identifying'],
        },
      },
    },
    required: ['entities', 'relationships'],
  },
};
