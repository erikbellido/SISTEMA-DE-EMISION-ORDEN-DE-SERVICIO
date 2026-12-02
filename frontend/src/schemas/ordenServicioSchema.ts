import { z } from 'zod';

export const ordenServicioSchema = z
  .object({
    cliente: z.object({
      tipoDocumento: z.enum(['DNI', 'RUC']),
      numeroDocumento: z
        .string()
        .trim()
        .regex(/^\d+$/, 'Solo se permiten dígitos numéricos'),
      nombres: z.string().trim().min(2, 'Ingrese nombres o razón social').max(150),
      apellidoPaterno: z.string().trim().max(80).optional(),
      apellidoMaterno: z.string().trim().max(80).optional(),
      direccionFiscal: z.string().trim().max(250).optional(),
      telefono: z
        .string()
        .trim()
        .regex(/^(\d{6,15})?$/, 'Teléfono/WhatsApp inválido (solo dígitos)')
        .optional(),
      correo: z
        .union([z.literal(''), z.string().trim().email('Correo electrónico inválido').max(120)])
        .optional(),
      origenDatos: z.enum(['RENIEC', 'SUNAT', 'MANUAL']),
    }),
    equipo: z.object({
      tipoEquipoId: z.number().int().positive('Seleccione tipo de equipo'),
      marcaId: z.number().int().positive('Seleccione marca'),
      modelo: z.string().trim().min(1, 'Ingrese el modelo del equipo').max(100),
      numeroSerie: z.string().trim().max(80).optional(),
      color: z.string().trim().max(40).optional(),
    }),
    usuarioReceptorId: z.number().int().positive('Seleccione usuario receptor'),
    usuarioAsignadoId: z.number().int().positive('Seleccione técnico asignado'),
    prioridad: z.enum(['BAJA', 'NORMAL', 'ALTA', 'URGENTE']),
    fallaReportada: z.string().trim().min(5, 'Describa la falla reportada').max(500),
    diagnosticoTecnico: z.string().trim().max(1000).optional(),
    accesoriosEntregados: z.string().trim().max(300).optional(),
    claveAccesoEquipo: z.string().trim().max(100).optional(),
    fechaEstimadaEntrega: z.string().optional(),
    esGarantiaTienda: z.boolean(),
    checklist: z.array(
      z.object({
        itemChecklistId: z.number().int().positive(),
        descripcion: z.string().optional(),
        estadoItem: z.enum(['OK', 'DANADO', 'FALTANTE', 'NO_APLICA']),
        observacion: z.string().max(200).optional(),
      })
    ),
    detalles: z.array(
      z.object({
        conceptoId: z.number().int().positive('Seleccione un concepto'),
        cantidad: z.number().positive('Cantidad > 0'),
        precioUnitario: z.number().min(0, 'Precio >= 0'),
        descuento: z.number().min(0, 'Descuento >= 0'),
        notaDetalle: z.string().max(200).optional(),
      })
    ),
  })
  .superRefine((data, ctx) => {
    const doc = data.cliente.numeroDocumento;
    if (data.cliente.tipoDocumento === 'DNI' && doc.length !== 8) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['cliente', 'numeroDocumento'],
        message: 'El DNI debe tener exactamente 8 dígitos.',
      });
    }
    if (
      data.cliente.tipoDocumento === 'RUC' &&
      (doc.length !== 11 || !/^(10|15|17|20)/.test(doc))
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['cliente', 'numeroDocumento'],
        message: 'El RUC debe tener 11 dígitos e iniciar con 10, 15, 17 o 20.',
      });
    }
    if (data.cliente.tipoDocumento === 'DNI' && !data.cliente.apellidoPaterno?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['cliente', 'apellidoPaterno'],
        message: 'El apellido paterno es obligatorio para DNI.',
      });
    }
    data.detalles.forEach((d, idx) => {
      if (d.descuento > d.cantidad * d.precioUnitario) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['detalles', idx, 'descuento'],
          message: 'El descuento supera el subtotal de la línea.',
        });
      }
    });
  });

export type OrdenServicioFormValues = z.infer<typeof ordenServicioSchema>;
