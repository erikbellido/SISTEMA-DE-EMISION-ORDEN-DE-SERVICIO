-- ============================================================================
-- 06. Token aleatorio para la página pública de seguimiento (QR)
--     Agrega TokenSeguimiento a dbo.OrdenesServicio y rellena las existentes.
-- ============================================================================
USE SoporteTecnicoDB;
GO

-- Los índices filtrados exigen estas opciones en la sesión
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
GO

IF COL_LENGTH('dbo.OrdenesServicio', 'TokenSeguimiento') IS NULL
BEGIN
    ALTER TABLE dbo.OrdenesServicio
        ADD TokenSeguimiento VARCHAR(16) NULL;
END
GO

-- Rellena las órdenes que aún no tienen token (12 caracteres hex)
UPDATE o
SET TokenSeguimiento = LOWER(LEFT(REPLACE(CONVERT(VARCHAR(36), NEWID()), '-', ''), 12))
FROM dbo.OrdenesServicio o
WHERE o.TokenSeguimiento IS NULL;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = 'UX_OrdenesServicio_TokenSeguimiento'
      AND object_id = OBJECT_ID('dbo.OrdenesServicio')
)
BEGIN
    CREATE UNIQUE INDEX UX_OrdenesServicio_TokenSeguimiento
        ON dbo.OrdenesServicio (TokenSeguimiento)
        WHERE TokenSeguimiento IS NOT NULL;
END
GO

SELECT OrdenServicioId, CodigoOrden, TokenSeguimiento
FROM dbo.OrdenesServicio;
GO
