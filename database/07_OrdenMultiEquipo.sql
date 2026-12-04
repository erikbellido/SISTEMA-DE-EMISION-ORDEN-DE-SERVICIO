/* ============================================================================
   07 - ORDEN DE SERVICIO CON VARIOS EQUIPOS
   ----------------------------------------------------------------------------
   Permite registrar N equipos dentro de una misma orden (mismo código, QR y
   estado general). Cada equipo conserva su propia falla, diagnóstico,
   accesorios, clave y checklist físico.

   Es idempotente: puede ejecutarse más de una vez sin duplicar datos.
   ============================================================================ */
USE SoporteTecnicoDB;
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
GO

BEGIN TRAN;

/* 1. Tabla de equipos de la orden ------------------------------------------ */
IF OBJECT_ID('dbo.OrdenServicioEquipos', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.OrdenServicioEquipos
    (
        OrdenServicioEquipoId   INT IDENTITY(1,1) NOT NULL,
        OrdenServicioId         INT NOT NULL,
        EquipoClienteId         INT NOT NULL,
        Posicion                INT NOT NULL CONSTRAINT DF_OSE_Posicion DEFAULT (1),
        FallaReportada          VARCHAR(500) NOT NULL,
        DiagnosticoTecnico      VARCHAR(1000) NULL,
        AccesoriosEntregados    VARCHAR(300) NULL,
        ClaveAccesoEquipo       VARCHAR(100) NULL,
        EsGarantiaTienda        BIT NOT NULL CONSTRAINT DF_OSE_EsGarantia DEFAULT (0),

        CONSTRAINT PK_OrdenServicioEquipos PRIMARY KEY (OrdenServicioEquipoId),
        CONSTRAINT FK_OSE_Orden FOREIGN KEY (OrdenServicioId)
            REFERENCES dbo.OrdenesServicio(OrdenServicioId),
        CONSTRAINT FK_OSE_Equipo FOREIGN KEY (EquipoClienteId)
            REFERENCES dbo.EquiposCliente(EquipoClienteId)
    );

    CREATE INDEX IX_OrdenServicioEquipos_Orden
        ON dbo.OrdenServicioEquipos(OrdenServicioId);
END
GO

/* 2. Backfill: cada orden histórica pasa a tener un equipo ------------------ */
INSERT INTO dbo.OrdenServicioEquipos
    (OrdenServicioId, EquipoClienteId, Posicion, FallaReportada, DiagnosticoTecnico,
     AccesoriosEntregados, ClaveAccesoEquipo, EsGarantiaTienda)
SELECT
    o.OrdenServicioId,
    o.EquipoClienteId,
    1,
    o.FallaReportada,
    o.DiagnosticoTecnico,
    o.AccesoriosEntregados,
    o.ClaveAccesoEquipo,
    o.EsGarantiaTienda
FROM dbo.OrdenesServicio o
WHERE NOT EXISTS
(
    SELECT 1 FROM dbo.OrdenServicioEquipos e
    WHERE e.OrdenServicioId = o.OrdenServicioId
);
GO

/* 3. Checklist pasa a pertenecer a un equipo de la orden -------------------- */
IF COL_LENGTH('dbo.OrdenChecklistRecepcion', 'OrdenServicioEquipoId') IS NULL
BEGIN
    ALTER TABLE dbo.OrdenChecklistRecepcion
        ADD OrdenServicioEquipoId INT NULL;
END
GO

UPDATE c
SET c.OrdenServicioEquipoId = e.OrdenServicioEquipoId
FROM dbo.OrdenChecklistRecepcion c
INNER JOIN dbo.OrdenServicioEquipos e
    ON e.OrdenServicioId = c.OrdenServicioId
   AND e.Posicion = 1
WHERE c.OrdenServicioEquipoId IS NULL;
GO

IF NOT EXISTS
(
    SELECT 1 FROM sys.key_constraints kc
    INNER JOIN sys.index_columns ic
        ON ic.object_id = kc.parent_object_id
       AND ic.index_id = kc.unique_index_id
    INNER JOIN sys.columns c
        ON c.object_id = ic.object_id
       AND c.column_id = ic.column_id
    WHERE kc.parent_object_id = OBJECT_ID('dbo.OrdenChecklistRecepcion')
      AND kc.name = 'PK_OrdenChecklist'
      AND c.name = 'OrdenServicioEquipoId'
)
BEGIN
    IF EXISTS
    (
        SELECT 1 FROM sys.key_constraints
        WHERE parent_object_id = OBJECT_ID('dbo.OrdenChecklistRecepcion')
          AND name = 'PK_OrdenChecklist'
    )
    BEGIN
        ALTER TABLE dbo.OrdenChecklistRecepcion DROP CONSTRAINT PK_OrdenChecklist;
    END

    ALTER TABLE dbo.OrdenChecklistRecepcion ALTER COLUMN OrdenServicioEquipoId INT NOT NULL;

    ALTER TABLE dbo.OrdenChecklistRecepcion
        ADD CONSTRAINT PK_OrdenChecklist PRIMARY KEY (OrdenServicioEquipoId, ItemChecklistId);
END
GO

IF NOT EXISTS
(
    SELECT 1 FROM sys.foreign_keys
    WHERE parent_object_id = OBJECT_ID('dbo.OrdenChecklistRecepcion')
      AND name = 'FK_Checklist_Equipo'
)
BEGIN
    ALTER TABLE dbo.OrdenChecklistRecepcion
        ADD CONSTRAINT FK_Checklist_Equipo FOREIGN KEY (OrdenServicioEquipoId)
            REFERENCES dbo.OrdenServicioEquipos(OrdenServicioEquipoId);
END
GO

COMMIT;

/* 4. Verificación ------------------------------------------------------------ */
SELECT
    o.OrdenServicioId,
    o.CodigoOrden,
    COUNT(DISTINCT e.OrdenServicioEquipoId) AS EquiposRegistrados,
    COUNT(c.ItemChecklistId) AS FilasChecklist
FROM dbo.OrdenesServicio o
LEFT JOIN dbo.OrdenServicioEquipos e ON e.OrdenServicioId = o.OrdenServicioId
LEFT JOIN dbo.OrdenChecklistRecepcion c ON c.OrdenServicioEquipoId = e.OrdenServicioEquipoId
GROUP BY o.OrdenServicioId, o.CodigoOrden
ORDER BY o.OrdenServicioId;
GO
