import PDFDocument from 'pdfkit';
import { repositorios } from '../../data/repositories/index.js';
import { servicioHistorial } from './ServicioHistorial.js';

/**
 * Modulo de Reportes (RF-5): reporte de notas en PDF para el estudiante y
 * reportes institucionales de ocupacion y rendimiento para el coordinador.
 */
export class ServicioReportes {
  constructor(repos = repositorios, historial = servicioHistorial) {
    this.repos = repos; this.historial = historial;
  }

  /** RF-4.3: genera el reporte de notas en PDF y lo escribe en el stream dado. */
  async generarReporteNotasPDF(estudianteId, stream) {
    const h = await this.historial.obtenerHistorial(estudianteId);
    const doc = new PDFDocument({ size: 'LETTER', margin: 50 });
    doc.pipe(stream);

    doc.fontSize(16).text('Universidad del Pacifico', { align: 'center' });
    doc.fontSize(12).text('Reporte de Historial Academico', { align: 'center' });
    doc.moveDown(1.2);

    doc.fontSize(10);
    doc.text(`Estudiante: ${h.estudiante.nombreCompleto}`);
    doc.text(`Carne: ${h.estudiante.carne ?? '-'}`);
    doc.text(`Carrera: ${h.estudiante.carrera?.nombre ?? '-'}`);
    doc.text(`Promedio acumulado: ${h.promedio ?? 'sin registro'}`);
    doc.text(`Creditos aprobados: ${h.creditosAprobados}`);
    doc.text(`Estado academico: ${h.estadoAcademico}`);
    doc.text(`Emitido: ${new Date().toLocaleString('es-CR')}`);
    doc.moveDown(1);

    for (const [cuatri, filas] of Object.entries(h.porCuatrimestre)) {
      doc.fontSize(11).text(cuatri, { underline: true });
      doc.moveDown(0.3).fontSize(9);
      for (const m of filas) {
        const c = m.seccion?.curso;
        doc.text(
          `${(c?.codigo ?? '').padEnd(10)} ${(c?.nombre ?? '').slice(0, 40).padEnd(42)} ` +
          `${String(c?.creditos ?? '').padStart(2)} cr   ` +
          `${String(m.notaFinal ?? '-').padStart(5)}   ${m.estado}`,
        );
      }
      doc.moveDown(0.8);
    }

    doc.fontSize(8).fillColor('#666')
       .text('Documento generado automaticamente por el Sistema de Matricula Universitaria.',
             50, doc.page.height - 70, { align: 'center' });
    doc.end();
    return h;
  }

  /** RF-5.1: ocupacion por curso del cuatrimestre indicado. */
  async reporteOcupacion(cuatrimestreId) {
    const cuatri = cuatrimestreId
      ? await this.repos.cuatrimestre.buscarPorId(cuatrimestreId)
      : await this.repos.cuatrimestre.buscarActivo();
    if (!cuatri) return { cuatrimestre: null, filas: [], resumen: {} };

    const secciones = await this.repos.seccion.listarPorCuatrimestre(cuatri.id);
    const filas = secciones.map((s) => {
      const ocupados = s.cupoMaximo - s.cupoDisponible;
      return {
        seccionId: s.id,
        curso: `${s.curso.codigo} - ${s.curso.nombre}`,
        seccion: s.numero,
        docente: s.docente?.nombreCompleto ?? 'Sin asignar',
        aula: s.aula,
        cupoMaximo: s.cupoMaximo,
        ocupados,
        disponibles: s.cupoDisponible,
        porcentajeOcupacion: s.cupoMaximo ? Number(((ocupados / s.cupoMaximo) * 100).toFixed(1)) : 0,
      };
    });

    const totalCupos = filas.reduce((t, f) => t + f.cupoMaximo, 0);
    const totalOcupados = filas.reduce((t, f) => t + f.ocupados, 0);
    return {
      cuatrimestre: cuatri,
      filas: filas.sort((a, b) => b.porcentajeOcupacion - a.porcentajeOcupacion),
      resumen: {
        totalSecciones: filas.length, totalCupos, totalOcupados,
        ocupacionGlobal: totalCupos ? Number(((totalOcupados / totalCupos) * 100).toFixed(1)) : 0,
        seccionesLlenas: filas.filter((f) => f.disponibles === 0).length,
      },
    };
  }

  /** RF-5.1: rendimiento academico agrupado por carrera. */
  async reporteRendimientoPorCarrera() {
    const carreras = await this.repos.usuario.modelo.sequelize.models.Carrera.findAll();
    const salida = [];

    for (const carrera of carreras) {
      const estudiantes = await this.repos.usuario.buscarTodos({ where: { carreraId: carrera.id } });
      let suma = 0, n = 0, aprobados = 0, reprobados = 0;

      for (const e of estudiantes) {
        const ms = await this.repos.matricula.buscarHistorial(e.id);
        for (const m of ms) {
          if (typeof m.notaFinal === 'number') { suma += m.notaFinal; n += 1; }
          if (m.estado === 'APROBADO') aprobados += 1;
          if (m.estado === 'REPROBADO') reprobados += 1;
        }
      }

      salida.push({
        carrera: carrera.nombre,
        codigo: carrera.codigo,
        estudiantes: estudiantes.length,
        promedioGeneral: n ? Number((suma / n).toFixed(2)) : null,
        cursosAprobados: aprobados,
        cursosReprobados: reprobados,
        tasaAprobacion: (aprobados + reprobados)
          ? Number(((aprobados / (aprobados + reprobados)) * 100).toFixed(1)) : null,
      });
    }
    return salida;
  }

  async reporteAuditoria(limite = 100) {
    return this.repos.auditoria.listarRecientes(limite);
  }
}

export const servicioReportes = new ServicioReportes();
