import { sampleDocument } from '../../use-case-editor/model/factory';
import type { CaseProject } from '../types';
import { createRequirement, emptyProject } from './factory';
import { generateFromUseCase, suggestEntitiesFor } from './sampleSupport';

/** Proyecto de ejemplo completo: casos de uso, requisitos, clases y secuencia. */
export function sampleProject(): CaseProject {
  const doc = sampleDocument();
  const enroll = doc.nodes.find((n) => n.id === 'uc_enroll')!;
  const login = doc.nodes.find((n) => n.id === 'uc_login')!;
  const coupon = doc.nodes.find((n) => n.id === 'uc_coupon')!;
  enroll.data.description = 'El estudiante se inscribe a un curso publicado de la plataforma.';
  enroll.data.scenarios = [
    { id: 's1', name: 'Flujo principal', type: 'Básico',
      steps: 'El estudiante elige un curso\nEl sistema muestra el detalle del curso\nEl estudiante confirma la inscripción\nEl sistema registra la inscripción' },
    { id: 's2', name: 'Curso sin cupo', type: 'Excepción', steps: 'El sistema informa que el curso no tiene cupo' },
  ];
  login.data.scenarios = [{ id: 's3', name: 'Flujo principal', type: 'Básico', steps: 'El estudiante ingresa sus credenciales\nEl sistema valida la cuenta' }];
  coupon.data.scenarios = [{ id: 's4', name: 'Flujo principal', type: 'Básico', steps: 'El estudiante ingresa el código del cupón\nEl sistema aplica el descuento' }];

  const project: CaseProject = { ...emptyProject('Plataforma de estudio'), useCases: doc };
  project.meta.description = 'Inscripción de estudiantes a cursos.';
  project.meta.author = 'Equipo docente';

  const rf = createRequirement('functional', []);
  rf.title = 'Inscripción a un curso';
  rf.description = 'El estudiante autenticado puede inscribirse a cualquier curso publicado con cupo.';
  rf.acceptanceCriteria = 'Se crea la inscripción\nEl cupo del curso disminuye en uno';
  rf.useCaseIds = ['uc_enroll', 'uc_login'];
  const rnf = createRequirement('non-functional', []);
  rnf.category = 'Rendimiento';
  rnf.title = 'Tiempo de respuesta';
  rnf.description = 'La inscripción debe confirmarse en menos de 2 segundos con 500 usuarios concurrentes.';
  rnf.useCaseIds = ['uc_enroll'];
  project.requirements = [rf, rnf];

  const entities = suggestEntitiesFor(project, 'uc_enroll');
  return generateFromUseCase(project, 'uc_enroll', {
    entities: entities.length ? entities : ['Curso', 'Inscripcion'],
    withRepositories: true,
    replaceSequence: true,
  }).project;
}
