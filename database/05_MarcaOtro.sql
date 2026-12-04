/* ============================================================
   MULTIVENTAS CENTENO EIRL — Soporte Técnico
   05. Marca "Otro / Ensamblado"
   Permite registrar PCs armadas con componentes de distintas
   marcas. Idempotente: se puede ejecutar varias veces.
   ============================================================ */

USE SoporteTecnicoDB;
GO

IF NOT EXISTS (SELECT 1 FROM dbo.Marcas WHERE Nombre = 'Otro / Ensamblado')
BEGIN
    INSERT INTO dbo.Marcas (Nombre) VALUES ('Otro / Ensamblado');
END
GO
