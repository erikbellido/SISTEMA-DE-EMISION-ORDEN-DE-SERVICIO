-- ============================================================================
-- 04. Tipo de intervención en Órdenes de Servicio + marca Brother
-- Ejecutar sobre: localhost\SQLEXPRESS -> SoporteTecnicoDB
-- Script idempotente: puede ejecutarse más de una vez sin error.
-- ============================================================================
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
GO

USE SoporteTecnicoDB;
GO

-- 1. Columna TipoIntervencion (MANTENIMIENTO | REPARACION | REPOTENCIACION | DIAGNOSTICO)
IF COL_LENGTH('dbo.OrdenesServicio', 'TipoIntervencion') IS NULL
BEGIN
    ALTER TABLE dbo.OrdenesServicio
        ADD TipoIntervencion VARCHAR(20) NOT NULL
            CONSTRAINT DF_OS_TipoIntervencion DEFAULT 'REPARACION';
END
GO

IF NOT EXISTS (
    SELECT 1
    FROM sys.check_constraints
    WHERE name = 'CK_OS_TipoIntervencion'
      AND parent_object_id = OBJECT_ID('dbo.OrdenesServicio')
)
BEGIN
    ALTER TABLE dbo.OrdenesServicio WITH CHECK
        ADD CONSTRAINT CK_OS_TipoIntervencion
        CHECK (TipoIntervencion IN ('MANTENIMIENTO', 'REPARACION', 'REPOTENCIACION', 'DIAGNOSTICO'));
END
GO

-- 2. Marca Brother (impresoras / multifuncionales)
IF NOT EXISTS (SELECT 1 FROM dbo.Marcas WHERE Nombre = 'Brother')
BEGIN
    INSERT INTO dbo.Marcas (Nombre) VALUES ('Brother');
END
GO

-- 3. Vista de resumen con el nuevo campo
CREATE OR ALTER VIEW dbo.vw_OrdenesServicioResumen AS
SELECT
    os.OrdenServicioId,
    os.CodigoOrden,
    os.EstadoActual,
    os.Prioridad,
    os.TipoIntervencion,
    os.FechaIngreso,
    os.FechaEstimadaEntrega,
    pCli.TipoDocumento AS ClienteTipoDocumento,
    pCli.NumeroDocumento AS ClienteNumeroDocumento,
    LTRIM(RTRIM(CONCAT(
        pCli.Nombres,
        CASE WHEN pCli.ApellidoPaterno IS NOT NULL THEN ' ' + pCli.ApellidoPaterno ELSE '' END,
        CASE WHEN pCli.ApellidoMaterno IS NOT NULL THEN ' ' + pCli.ApellidoMaterno ELSE '' END
    ))) AS ClienteNombreCompleto,
    pCli.Telefono AS ClienteTelefono,
    uAsig.UsuarioId AS TecnicoAsignadoId,
    CONCAT(pTec.Nombres, ' ', ISNULL(pTec.ApellidoPaterno, '')) AS TecnicoAsignadoNombre,
    te.Nombre AS TipoEquipo,
    m.Nombre AS Marca,
    ec.Modelo,
    ec.NumeroSerie,
    CAST(ISNULL(SUM((d.Cantidad * d.PrecioUnitario) - d.Descuento), 0.00) AS DECIMAL(10,2)) AS TotalConIgv,
    CAST(ISNULL(SUM((d.Cantidad * d.PrecioUnitario) - d.Descuento), 0.00) / 1.18 AS DECIMAL(10,2)) AS SubTotalGravado,
    CAST(
        ISNULL(SUM((d.Cantidad * d.PrecioUnitario) - d.Descuento), 0.00)
        - CAST(ISNULL(SUM((d.Cantidad * d.PrecioUnitario) - d.Descuento), 0.00) / 1.18 AS DECIMAL(10,2))
        AS DECIMAL(10,2)
    ) AS Igv18
FROM dbo.OrdenesServicio os
INNER JOIN dbo.Clientes c ON os.ClienteId = c.ClienteId
INNER JOIN dbo.Personas pCli ON c.PersonaId = pCli.PersonaId
INNER JOIN dbo.Usuarios uAsig ON os.UsuarioAsignadoId = uAsig.UsuarioId
INNER JOIN dbo.Personas pTec ON uAsig.PersonaId = pTec.PersonaId
INNER JOIN dbo.EquiposCliente ec ON os.EquipoClienteId = ec.EquipoClienteId
INNER JOIN dbo.TiposEquipo te ON ec.TipoEquipoId = te.TipoEquipoId
INNER JOIN dbo.Marcas m ON ec.MarcaId = m.MarcaId
LEFT JOIN dbo.DetalleOrdenServicio d ON os.OrdenServicioId = d.OrdenServicioId
GROUP BY
    os.OrdenServicioId, os.CodigoOrden, os.EstadoActual, os.Prioridad, os.TipoIntervencion,
    os.FechaIngreso, os.FechaEstimadaEntrega,
    pCli.TipoDocumento, pCli.NumeroDocumento, pCli.Nombres, pCli.ApellidoPaterno, pCli.ApellidoMaterno, pCli.Telefono,
    uAsig.UsuarioId, pTec.Nombres, pTec.ApellidoPaterno,
    te.Nombre, m.Nombre, ec.Modelo, ec.NumeroSerie;
GO

PRINT 'Migración 04 aplicada: TipoIntervencion + marca Brother + vista actualizada.';
GO
