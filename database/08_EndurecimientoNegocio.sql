/* ============================================================
   08_EndurecimientoNegocio.sql
   Script idempotente sobre SoporteTecnicoDB existente:
   1. Tabla dbo.CorrelativosAnuales (reemplaza la secuencia global)
      y respaldo del ultimo numero por anio segun los codigos OS existentes.
   2. Elimina la secuencia dbo.SeqOrdenServicioNumero.
   3. Columna Version (ROWVERSION) en OrdenesServicio -> control de concurrencia.
   4. Columnas IntentosFallidos / BloqueadoHasta en Usuarios -> bloqueo anti fuerza bruta.
   Ejecutar con:
   sqlcmd -S "localhost\SQLEXPRESS" -E -C -b -i 08_EndurecimientoNegocio.sql
   ============================================================ */

USE SoporteTecnicoDB;
GO

SET NOCOUNT ON;
SET XACT_ABORT ON;
SET QUOTED_IDENTIFIER ON; /* Requerido para columnas ROWVERSION */
GO

/* ---------- 1. Correlativos anuales ---------- */
IF OBJECT_ID('dbo.CorrelativosAnuales', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.CorrelativosAnuales (
        Anio         INT NOT NULL PRIMARY KEY,
        UltimoNumero INT NOT NULL
    );
    PRINT 'Tabla dbo.CorrelativosAnuales creada.';
END
ELSE
    PRINT 'Tabla dbo.CorrelativosAnuales ya existia.';
GO

/* Respaldo del maximo numero emitido por anio (solo si el anio aun no esta registrado).
   Formato de codigo: OS-AAAA-NNNNN */
IF EXISTS (SELECT 1 FROM dbo.OrdenesServicio WHERE CodigoOrden LIKE 'OS-____-_____')
BEGIN
    INSERT INTO dbo.CorrelativosAnuales (Anio, UltimoNumero)
    SELECT t.Anio, t.MaxNumero
    FROM (
        SELECT CAST(SUBSTRING(CodigoOrden, 4, 4) AS INT) AS Anio,
               MAX(CAST(RIGHT(CodigoOrden, 5) AS INT))   AS MaxNumero
        FROM dbo.OrdenesServicio
        WHERE CodigoOrden LIKE 'OS-____-_____'
          AND SUBSTRING(CodigoOrden, 4, 4) NOT LIKE '%[^0-9]%'
          AND RIGHT(CodigoOrden, 5) NOT LIKE '%[^0-9]%'
        GROUP BY SUBSTRING(CodigoOrden, 4, 4)
    ) t
    WHERE NOT EXISTS (SELECT 1 FROM dbo.CorrelativosAnuales c WHERE c.Anio = t.Anio);

    PRINT CONCAT('Correlativos respaldados desde ordenes existentes: ', @@ROWCOUNT);
END
GO

/* ---------- 2. Eliminar secuencia global antigua ---------- */
IF OBJECT_ID('dbo.SeqOrdenServicioNumero', 'SO') IS NOT NULL
BEGIN
    DROP SEQUENCE dbo.SeqOrdenServicioNumero;
    PRINT 'Secuencia dbo.SeqOrdenServicioNumero eliminada.';
END
ELSE
    PRINT 'La secuencia dbo.SeqOrdenServicioNumero ya no existia.';
GO

/* ---------- 3. Control de concurrencia en OrdenesServicio ---------- */
IF NOT EXISTS (SELECT 1 FROM sys.columns
               WHERE object_id = OBJECT_ID('dbo.OrdenesServicio') AND name = 'Version')
BEGIN
    ALTER TABLE dbo.OrdenesServicio ADD Version ROWVERSION NOT NULL;
    PRINT 'Columna Version (ROWVERSION) agregada a OrdenesServicio.';
END
ELSE
    PRINT 'La columna Version ya existia en OrdenesServicio.';
GO

/* ---------- 4. Bloqueo anti fuerza bruta en Usuarios ---------- */
IF NOT EXISTS (SELECT 1 FROM sys.columns
               WHERE object_id = OBJECT_ID('dbo.Usuarios') AND name = 'IntentosFallidos')
BEGIN
    ALTER TABLE dbo.Usuarios ADD
        IntentosFallidos INT NOT NULL CONSTRAINT DF_Usuarios_IntentosFallidos DEFAULT 0;
    PRINT 'Columna IntentosFallidos agregada a Usuarios.';
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.columns
               WHERE object_id = OBJECT_ID('dbo.Usuarios') AND name = 'BloqueadoHasta')
BEGIN
    ALTER TABLE dbo.Usuarios ADD
        BloqueadoHasta DATETIME2(0) NULL;
    PRINT 'Columna BloqueadoHasta agregada a Usuarios.';
END
GO

/* ---------- Verificacion ---------- */
SELECT 'CorrelativosAnuales' AS Objeto, CAST(COUNT(*) AS VARCHAR(20)) AS Detalle FROM dbo.CorrelativosAnuales
UNION ALL
SELECT 'OrdenesServicio.Version', IIF(EXISTS(SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.OrdenesServicio') AND name = 'Version'), 'OK', 'FALTA')
UNION ALL
SELECT 'Usuarios.IntentosFallidos', IIF(EXISTS(SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.Usuarios') AND name = 'IntentosFallidos'), 'OK', 'FALTA')
UNION ALL
SELECT 'Usuarios.BloqueadoHasta', IIF(EXISTS(SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.Usuarios') AND name = 'BloqueadoHasta'), 'OK', 'FALTA')
UNION ALL
SELECT 'SeqOrdenServicioNumero', IIF(OBJECT_ID('dbo.SeqOrdenServicioNumero', 'SO') IS NULL, 'Eliminada', 'AUN EXISTE');
GO
