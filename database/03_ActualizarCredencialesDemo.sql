-- ============================================================================
-- ACTUALIZACIÓN DE CREDENCIALES DEMO (para bases de datos ya creadas)
-- Ejecutar una sola vez sobre SoporteTecnicoDB.
--
-- Usuario jefe   : cmendoza  / Jefe2026!
-- Usuario técnico: eparco    / Tecnico2026!
--
-- IMPORTANTE: cambie estas contraseñas desde el sistema en producción.
-- ============================================================================
USE SoporteTecnicoDB;
GO

UPDATE dbo.Usuarios
SET PasswordHash = 'pbkdf2-sha256$100000$4UalgB7CTo5FTuq3fHhttA==$svrAtnD9ewWAQTO3LD6Dye/6OmDLyDtZ9MxtC3mFnFE='
WHERE NombreUsuario = 'cmendoza';

IF @@ROWCOUNT = 0
    PRINT 'No se encontró el usuario cmendoza. Ejecute 02_SeedData.sql o cree el jefe desde la base.';
GO

UPDATE dbo.Usuarios
SET PasswordHash = 'pbkdf2-sha256$100000$VEWWIJ+U3H9FGF4c/eCa7A==$bL1Rcn2uBYhUTf4cbJ11mYzsGop/tnx+f9Pdx0TuoMY='
WHERE NombreUsuario = 'eparco';

IF @@ROWCOUNT = 0
    PRINT 'No se encontró el usuario eparco. Ejecute 02_SeedData.sql o cree el técnico desde el sistema.';
GO

PRINT 'Credenciales demo actualizadas. Cambie las contraseñas en producción.';
GO
