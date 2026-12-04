-- ============================================================================
-- DATOS SEMILLA INICIALES PARA SoporteTecnicoDB
-- ============================================================================
USE SoporteTecnicoDB;
GO

-- 1. Roles
IF NOT EXISTS (SELECT 1 FROM dbo.Roles WHERE Codigo = 'JEFE_SOPORTE')
BEGIN
    INSERT INTO dbo.Roles (Codigo, Nombre, Descripcion)
    VALUES
        ('JEFE_SOPORTE', 'Jefe de Soporte Técnico', 'Administra usuarios técnicos, catálogos, reasignaciones y reportes globales.'),
        ('TECNICO', 'Técnico de Soporte', 'Emite órdenes de servicio, diagnostica y registra sus reparaciones realizadas.');
END
GO

-- 2. Personal inicial de soporte (Jefe + Técnico)
IF NOT EXISTS (SELECT 1 FROM dbo.Personas WHERE NumeroDocumento = '40112233')
BEGIN
    INSERT INTO dbo.Personas (TipoDocumento, NumeroDocumento, Nombres, ApellidoPaterno, ApellidoMaterno, Telefono, Correo, OrigenDatos)
    VALUES
        ('DNI', '40112233', 'CARLOS ALBERTO', 'MENDOZA', 'QUISPE', '999111222', 'cmendoza@tiendatech.pe', 'MANUAL'),
        ('DNI', '45223344', 'LUIS ENRIQUE', 'PARCO', 'VARGAS', '988222333', 'eparco@tiendatech.pe', 'MANUAL');

    DECLARE @PersonaJefeId INT = (SELECT PersonaId FROM dbo.Personas WHERE NumeroDocumento = '40112233');
    DECLARE @PersonaTecId  INT = (SELECT PersonaId FROM dbo.Personas WHERE NumeroDocumento = '45223344');
    DECLARE @RolJefeId     TINYINT = (SELECT RolId FROM dbo.Roles WHERE Codigo = 'JEFE_SOPORTE');
    DECLARE @RolTecId      TINYINT = (SELECT RolId FROM dbo.Roles WHERE Codigo = 'TECNICO');

    INSERT INTO dbo.Usuarios (PersonaId, RolId, NombreUsuario, PasswordHash, Especialidad, Activo, CreadoPorUsuarioId)
    VALUES (@PersonaJefeId, @RolJefeId, 'cmendoza', 'pbkdf2-sha256$100000$4UalgB7CTo5FTuq3fHhttA==$svrAtnD9ewWAQTO3LD6Dye/6OmDLyDtZ9MxtC3mFnFE=', 'Gestión / Diagnóstico Avanzado', 1, NULL);
    -- Contraseña demo del jefe: Jefe2026!  (CAMBIAR EN PRODUCCIÓN)

    DECLARE @JefeUsuarioId INT = SCOPE_IDENTITY();

    INSERT INTO dbo.Usuarios (PersonaId, RolId, NombreUsuario, PasswordHash, Especialidad, Activo, CreadoPorUsuarioId)
    VALUES (@PersonaTecId, @RolTecId, 'eparco', 'pbkdf2-sha256$100000$VEWWIJ+U3H9FGF4c/eCa7A==$bL1Rcn2uBYhUTf4cbJ11mYzsGop/tnx+f9Pdx0TuoMY=', 'Laptops, Placas y Redes', 1, @JefeUsuarioId);
    -- Contraseña demo del técnico: Tecnico2026!  (CAMBIAR EN PRODUCCIÓN)
END
GO

-- 3. Tipos de Equipo
INSERT INTO dbo.TiposEquipo (Nombre)
SELECT v.Nombre
FROM (VALUES
    ('Laptop'),
    ('PC de Escritorio'),
    ('Impresora'),
    ('Monitor'),
    ('Componente'),
    ('All-in-One')
) AS v(Nombre)
WHERE NOT EXISTS (SELECT 1 FROM dbo.TiposEquipo t WHERE t.Nombre = v.Nombre);
GO

-- 4. Marcas
INSERT INTO dbo.Marcas (Nombre)
SELECT v.Nombre
FROM (VALUES
    ('Lenovo'),
    ('HP'),
    ('Dell'),
    ('Asus'),
    ('Acer'),
    ('Apple'),
    ('Epson'),
    ('Canon'),
    ('Brother'),
    ('LG'),
    ('Samsung'),
    ('MSI'),
    ('Genérico / Compatible'),
    ('Otro / Ensamblado')
) AS v(Nombre)
WHERE NOT EXISTS (SELECT 1 FROM dbo.Marcas m WHERE m.Nombre = v.Nombre);
GO

-- 5. Items de Checklist de Recepción Física
INSERT INTO dbo.ItemsChecklist (Descripcion, Activo)
SELECT v.Descripcion, 1
FROM (VALUES
    ('Pantalla / Display sin rayones, manchas ni fisuras'),
    ('Teclado completo y teclas funcionales'),
    ('Touchpad / Botones sin desgaste severo ni hundimientos'),
    ('Carcasa y bisagras sin golpes, rajaduras o aberturas'),
    ('Tornillería de base completa'),
    ('Puertos USB, HDMI, Audio y Jack de carga intactos'),
    ('Enciende al momento de la recepción')
) AS v(Descripcion)
WHERE NOT EXISTS (SELECT 1 FROM dbo.ItemsChecklist i WHERE i.Descripcion = v.Descripcion);
GO

-- 6. Catálogo de Conceptos de Servicio y Repuestos (Precios en S/ incluyen IGV 18%)
INSERT INTO dbo.CatalogoConceptosServicio (TipoConcepto, Codigo, Descripcion, PrecioBase, Activo)
SELECT v.TipoConcepto, v.Codigo, v.Descripcion, v.PrecioBase, 1
FROM (VALUES
    ('SERVICIO', 'SRV-DIAG', 'Diagnóstico Técnico Especializado', 35.00),
    ('SERVICIO', 'SRV-MANT-LAP', 'Mantenimiento Preventivo Laptop (Limpieza + Pasta Térmica)', 80.00),
    ('SERVICIO', 'SRV-MANT-PC', 'Mantenimiento Preventivo PC Escritorio', 70.00),
    ('SERVICIO', 'SRV-FORMATEO', 'Instalación de SO, Drivers y Respaldo Básico', 60.00),
    ('SERVICIO', 'SRV-MANT-IMP', 'Mantenimiento y Purga de Cabezal Impresora', 90.00),
    ('REPUESTO', 'REP-SSD-512', 'Unidad SSD NVMe M.2 512GB', 185.00),
    ('REPUESTO', 'REP-RAM-8DDR4', 'Memoria RAM 8GB DDR4 Laptop/PC', 110.00),
    ('REPUESTO', 'REP-PASTA-PRO', 'Pasta Térmica Alto Rendimiento', 25.00),
    ('REPUESTO', 'REP-CARG-UNI', 'Cargador Original / Certificado 65W', 120.00)
) AS v(TipoConcepto, Codigo, Descripcion, PrecioBase)
WHERE NOT EXISTS (SELECT 1 FROM dbo.CatalogoConceptosServicio c WHERE c.Codigo = v.Codigo);
GO
