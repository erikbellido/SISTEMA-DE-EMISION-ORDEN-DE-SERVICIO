-- ============================================================================
-- SISTEMA DE EMISIÓN DE ÓRDENES DE SERVICIO Y SOPORTE TÉCNICO (PERÚ)
-- Motor: SQL Server 2022 / 2025 (T-SQL, 3FN)
-- Base: SoporteTecnicoDB (extendida para soportar DNI 8 dígitos + RUC 11 dígitos)
-- ============================================================================

IF DB_ID(N'SoporteTecnicoDB') IS NULL
BEGIN
    CREATE DATABASE SoporteTecnicoDB;
END
GO

USE SoporteTecnicoDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- ============================================================================
-- 1. IDENTIDAD BASE (RENIEC DNI / SUNAT RUC / MANUAL)
-- ============================================================================
CREATE TABLE dbo.Personas (
    PersonaId               INT IDENTITY(1,1) PRIMARY KEY,
    TipoDocumento           VARCHAR(3) NOT NULL CONSTRAINT DF_Personas_TipoDoc DEFAULT 'DNI',
    NumeroDocumento         VARCHAR(11) NOT NULL,
    Nombres                 VARCHAR(150) NOT NULL, -- Nombres (DNI) o Razón Social (RUC)
    ApellidoPaterno         VARCHAR(80) NULL,      -- NULL permitido para RUC Jurídico (20...)
    ApellidoMaterno         VARCHAR(80) NULL,
    DireccionFiscal         VARCHAR(250) NULL,
    Telefono                VARCHAR(20) NULL,
    Correo                  VARCHAR(120) NULL,
    OrigenDatos             VARCHAR(15) NOT NULL CONSTRAINT DF_Personas_Origen DEFAULT 'RENIEC',
    FechaConsultaExterna    DATETIME2(0) NOT NULL CONSTRAINT DF_Personas_FechaConsulta DEFAULT SYSDATETIME(),
    FechaRegistro           DATETIME2(0) NOT NULL CONSTRAINT DF_Personas_FechaRegistro DEFAULT SYSDATETIME(),

    CONSTRAINT UQ_Personas_NumeroDocumento UNIQUE (NumeroDocumento),
    CONSTRAINT CK_Personas_TipoDocumento CHECK (TipoDocumento IN ('DNI', 'RUC')),
    CONSTRAINT CK_Personas_NumeroDocumentoFormato CHECK (
        NumeroDocumento NOT LIKE '%[^0-9]%'
        AND (
            (TipoDocumento = 'DNI' AND LEN(NumeroDocumento) = 8)
            OR
            (TipoDocumento = 'RUC' AND LEN(NumeroDocumento) = 11 AND LEFT(NumeroDocumento, 2) IN ('10', '15', '17', '20'))
        )
    ),
    CONSTRAINT CK_Personas_Origen CHECK (OrigenDatos IN ('RENIEC', 'SUNAT', 'MANUAL'))
);
GO

-- ============================================================================
-- 2. SEGURIDAD, ROLES Y GESTIÓN DE USUARIOS (JEFE DE SOPORTE Y TÉCNICOS)
-- ============================================================================
CREATE TABLE dbo.Roles (
    RolId           TINYINT IDENTITY(1,1) PRIMARY KEY,
    Codigo          VARCHAR(30) NOT NULL,
    Nombre          VARCHAR(60) NOT NULL,
    Descripcion     VARCHAR(200) NULL,

    CONSTRAINT UQ_Roles_Codigo UNIQUE (Codigo)
);
GO

CREATE TABLE dbo.Usuarios (
    UsuarioId           INT IDENTITY(1,1) PRIMARY KEY,
    PersonaId           INT NOT NULL,
    RolId               TINYINT NOT NULL,
    NombreUsuario       VARCHAR(50) NOT NULL, -- Ej: eparco o DNI
    PasswordHash        VARCHAR(255) NOT NULL,
    Especialidad        VARCHAR(100) NULL,    -- Ej: Laptops, Impresoras, Redes
    Activo              BIT NOT NULL CONSTRAINT DF_Usuarios_Activo DEFAULT 1,
    IntentosFallidos    INT NOT NULL CONSTRAINT DF_Usuarios_IntentosFallidos DEFAULT 0,
    BloqueadoHasta      DATETIME2(0) NULL,
    CreadoPorUsuarioId  INT NULL,
    UltimoAcceso        DATETIME2(0) NULL,
    FechaCreacion       DATETIME2(0) NOT NULL CONSTRAINT DF_Usuarios_FechaCreacion DEFAULT SYSDATETIME(),

    CONSTRAINT UQ_Usuarios_PersonaId UNIQUE (PersonaId),
    CONSTRAINT UQ_Usuarios_NombreUsuario UNIQUE (NombreUsuario),
    CONSTRAINT FK_Usuarios_Personas FOREIGN KEY (PersonaId) REFERENCES dbo.Personas(PersonaId),
    CONSTRAINT FK_Usuarios_Roles FOREIGN KEY (RolId) REFERENCES dbo.Roles(RolId),
    CONSTRAINT FK_Usuarios_CreadoPor FOREIGN KEY (CreadoPorUsuarioId) REFERENCES dbo.Usuarios(UsuarioId)
);
GO

-- ============================================================================
-- 3. CLIENTES Y EQUIPOS REGISTRADOS
-- ============================================================================
CREATE TABLE dbo.Clientes (
    ClienteId       INT IDENTITY(1,1) PRIMARY KEY,
    PersonaId       INT NOT NULL,
    Observaciones   VARCHAR(250) NULL,
    Activo          BIT NOT NULL CONSTRAINT DF_Clientes_Activo DEFAULT 1,
    FechaAlta       DATETIME2(0) NOT NULL CONSTRAINT DF_Clientes_FechaAlta DEFAULT SYSDATETIME(),

    CONSTRAINT UQ_Clientes_PersonaId UNIQUE (PersonaId),
    CONSTRAINT FK_Clientes_Personas FOREIGN KEY (PersonaId) REFERENCES dbo.Personas(PersonaId)
);
GO

CREATE TABLE dbo.TiposEquipo (
    TipoEquipoId    INT IDENTITY(1,1) PRIMARY KEY,
    Nombre          VARCHAR(60) NOT NULL,

    CONSTRAINT UQ_TiposEquipo_Nombre UNIQUE (Nombre)
);
GO

CREATE TABLE dbo.Marcas (
    MarcaId         INT IDENTITY(1,1) PRIMARY KEY,
    Nombre          VARCHAR(60) NOT NULL,

    CONSTRAINT UQ_Marcas_Nombre UNIQUE (Nombre)
);
GO

CREATE TABLE dbo.EquiposCliente (
    EquipoClienteId     INT IDENTITY(1,1) PRIMARY KEY,
    ClienteId           INT NOT NULL,
    TipoEquipoId        INT NOT NULL,
    MarcaId             INT NOT NULL,
    Modelo              VARCHAR(100) NOT NULL,
    NumeroSerie         VARCHAR(80) NULL,
    Color               VARCHAR(40) NULL,
    FechaRegistro       DATETIME2(0) NOT NULL CONSTRAINT DF_EquiposCliente_FechaRegistro DEFAULT SYSDATETIME(),

    CONSTRAINT FK_Equipos_Cliente FOREIGN KEY (ClienteId) REFERENCES dbo.Clientes(ClienteId),
    CONSTRAINT FK_Equipos_Tipo FOREIGN KEY (TipoEquipoId) REFERENCES dbo.TiposEquipo(TipoEquipoId),
    CONSTRAINT FK_Equipos_Marca FOREIGN KEY (MarcaId) REFERENCES dbo.Marcas(MarcaId)
);
GO

-- Índice único filtrado: permite múltiples equipos sin serie (NULL), pero evita duplicar un S/N real
CREATE UNIQUE INDEX UX_EquiposCliente_NumeroSerie
    ON dbo.EquiposCliente(NumeroSerie)
    WHERE NumeroSerie IS NOT NULL;
GO

CREATE INDEX IX_EquiposCliente_ClienteId
    ON dbo.EquiposCliente(ClienteId);
GO

-- ============================================================================
-- 4. ÓRDENES DE SERVICIO, CHECKLIST Y TRAZABILIDAD POR USUARIO
-- ============================================================================
CREATE TABLE dbo.CorrelativosAnuales (
    Anio         INT NOT NULL PRIMARY KEY,
    UltimoNumero INT NOT NULL
);
GO

CREATE TABLE dbo.OrdenesServicio (
    OrdenServicioId         INT IDENTITY(1,1) PRIMARY KEY,
    CodigoOrden             VARCHAR(20) NOT NULL, -- Ej: OS-2026-00001
    TokenSeguimiento        VARCHAR(16) NULL,      -- Acceso público al seguimiento (QR)
    ClienteId               INT NOT NULL,
    EquipoClienteId         INT NOT NULL,
    UsuarioReceptorId       INT NOT NULL,         -- Usuario autenticado que emitió la OS
    UsuarioAsignadoId       INT NOT NULL,         -- Técnico responsable del servicio
    EstadoActual            VARCHAR(25) NOT NULL CONSTRAINT DF_OS_EstadoActual DEFAULT 'RECIBIDO',
    Prioridad               VARCHAR(15) NOT NULL CONSTRAINT DF_OS_Prioridad DEFAULT 'NORMAL',
    TipoIntervencion        VARCHAR(20) NOT NULL CONSTRAINT DF_OS_TipoIntervencion DEFAULT 'REPARACION',
    FallaReportada          VARCHAR(500) NOT NULL,
    DiagnosticoTecnico      VARCHAR(1000) NULL,
    AccesoriosEntregados    VARCHAR(300) NULL,
    ClaveAccesoEquipo       VARCHAR(100) NULL,
    FechaIngreso            DATETIME2(0) NOT NULL CONSTRAINT DF_OS_FechaIngreso DEFAULT SYSDATETIME(),
    FechaEstimadaEntrega    DATETIME2(0) NULL,
    FechaEntregaReal        DATETIME2(0) NULL,
    EsGarantiaTienda        BIT NOT NULL CONSTRAINT DF_OS_EsGarantia DEFAULT 0,
    Version                 ROWVERSION NOT NULL,

    CONSTRAINT UQ_OS_CodigoOrden UNIQUE (CodigoOrden),
    CONSTRAINT FK_OS_Cliente FOREIGN KEY (ClienteId) REFERENCES dbo.Clientes(ClienteId),
    CONSTRAINT FK_OS_Equipo FOREIGN KEY (EquipoClienteId) REFERENCES dbo.EquiposCliente(EquipoClienteId),
    CONSTRAINT FK_OS_UsuarioReceptor FOREIGN KEY (UsuarioReceptorId) REFERENCES dbo.Usuarios(UsuarioId),
    CONSTRAINT FK_OS_UsuarioAsignado FOREIGN KEY (UsuarioAsignadoId) REFERENCES dbo.Usuarios(UsuarioId),
    CONSTRAINT CK_OS_Estado CHECK (
        EstadoActual IN (
            'RECIBIDO', 'EN_DIAGNOSTICO', 'ESPERANDO_APROBACION',
            'EN_REPARACION', 'LISTO_PARA_ENTREGA', 'ENTREGADO', 'ANULADO'
        )
    ),
    CONSTRAINT CK_OS_Prioridad CHECK (Prioridad IN ('BAJA', 'NORMAL', 'ALTA', 'URGENTE')),
    CONSTRAINT CK_OS_TipoIntervencion CHECK (TipoIntervencion IN ('MANTENIMIENTO', 'REPARACION', 'REPOTENCIACION', 'DIAGNOSTICO'))
);
GO

CREATE UNIQUE INDEX UX_OrdenesServicio_TokenSeguimiento
    ON dbo.OrdenesServicio (TokenSeguimiento)
    WHERE TokenSeguimiento IS NOT NULL;
GO

CREATE INDEX IX_OrdenesServicio_Estado_Fecha
    ON dbo.OrdenesServicio(EstadoActual, FechaIngreso DESC);
GO

CREATE INDEX IX_OrdenesServicio_ClienteId
    ON dbo.OrdenesServicio(ClienteId);
GO

CREATE INDEX IX_OrdenesServicio_UsuarioAsignadoId
    ON dbo.OrdenesServicio(UsuarioAsignadoId, EstadoActual);
GO

-- Equipos incluidos en la orden (una orden puede recibir varios equipos)
CREATE TABLE dbo.OrdenServicioEquipos (
    OrdenServicioEquipoId   INT IDENTITY(1,1) PRIMARY KEY,
    OrdenServicioId         INT NOT NULL,
    EquipoClienteId         INT NOT NULL,
    Posicion                INT NOT NULL CONSTRAINT DF_OSE_Posicion DEFAULT 1,
    FallaReportada          VARCHAR(500) NOT NULL,
    DiagnosticoTecnico      VARCHAR(1000) NULL,
    AccesoriosEntregados    VARCHAR(300) NULL,
    ClaveAccesoEquipo       VARCHAR(100) NULL,
    EsGarantiaTienda        BIT NOT NULL CONSTRAINT DF_OSE_EsGarantia DEFAULT 0,

    CONSTRAINT FK_OSE_Orden FOREIGN KEY (OrdenServicioId) REFERENCES dbo.OrdenesServicio(OrdenServicioId),
    CONSTRAINT FK_OSE_Equipo FOREIGN KEY (EquipoClienteId) REFERENCES dbo.EquiposCliente(EquipoClienteId)
);
GO

CREATE INDEX IX_OrdenServicioEquipos_Orden
    ON dbo.OrdenServicioEquipos(OrdenServicioId);
GO

CREATE TABLE dbo.ItemsChecklist (
    ItemChecklistId     INT IDENTITY(1,1) PRIMARY KEY,
    Descripcion         VARCHAR(100) NOT NULL,
    Activo              BIT NOT NULL CONSTRAINT DF_ItemsChecklist_Activo DEFAULT 1,

    CONSTRAINT UQ_ItemsChecklist_Descripcion UNIQUE (Descripcion)
);
GO

CREATE TABLE dbo.OrdenChecklistRecepcion (
    OrdenServicioEquipoId INT NOT NULL,
    OrdenServicioId     INT NOT NULL,
    ItemChecklistId     INT NOT NULL,
    EstadoItem          VARCHAR(20) NOT NULL,
    Observacion         VARCHAR(200) NULL,

    CONSTRAINT PK_OrdenChecklist PRIMARY KEY (OrdenServicioEquipoId, ItemChecklistId),
    CONSTRAINT FK_Checklist_Equipo FOREIGN KEY (OrdenServicioEquipoId) REFERENCES dbo.OrdenServicioEquipos(OrdenServicioEquipoId),
    CONSTRAINT FK_Checklist_OS FOREIGN KEY (OrdenServicioId) REFERENCES dbo.OrdenesServicio(OrdenServicioId),
    CONSTRAINT FK_Checklist_Item FOREIGN KEY (ItemChecklistId) REFERENCES dbo.ItemsChecklist(ItemChecklistId),
    CONSTRAINT CK_Checklist_Estado CHECK (EstadoItem IN ('OK', 'DANADO', 'FALTANTE', 'NO_APLICA'))
);
GO

CREATE TABLE dbo.HistorialEstadosOS (
    HistorialId         INT IDENTITY(1,1) PRIMARY KEY,
    OrdenServicioId     INT NOT NULL,
    UsuarioId           INT NOT NULL,
    EstadoAnterior      VARCHAR(25) NULL,
    EstadoNuevo         VARCHAR(25) NOT NULL,
    Comentario          VARCHAR(500) NULL,
    FechaCambio         DATETIME2(0) NOT NULL CONSTRAINT DF_Historial_FechaCambio DEFAULT SYSDATETIME(),

    CONSTRAINT FK_Historial_OS FOREIGN KEY (OrdenServicioId) REFERENCES dbo.OrdenesServicio(OrdenServicioId),
    CONSTRAINT FK_Historial_Usuario FOREIGN KEY (UsuarioId) REFERENCES dbo.Usuarios(UsuarioId),
    CONSTRAINT CK_Historial_EstadoNuevo CHECK (
        EstadoNuevo IN (
            'RECIBIDO', 'EN_DIAGNOSTICO', 'ESPERANDO_APROBACION',
            'EN_REPARACION', 'LISTO_PARA_ENTREGA', 'ENTREGADO', 'ANULADO'
        )
    )
);
GO

CREATE INDEX IX_HistorialEstadosOS_OrdenServicioId
    ON dbo.HistorialEstadosOS(OrdenServicioId, FechaCambio DESC);
GO

-- ============================================================================
-- 5. SERVICIOS REALIZADOS, REPUESTOS Y DETALLE DE LA ORDEN
-- ============================================================================
CREATE TABLE dbo.CatalogoConceptosServicio (
    ConceptoId      INT IDENTITY(1,1) PRIMARY KEY,
    TipoConcepto    VARCHAR(15) NOT NULL, -- 'SERVICIO' o 'REPUESTO'
    Codigo          VARCHAR(30) NOT NULL,
    Descripcion     VARCHAR(150) NOT NULL,
    PrecioBase      DECIMAL(10,2) NOT NULL,
    Activo          BIT NOT NULL CONSTRAINT DF_CatalogoConceptos_Activo DEFAULT 1,

    CONSTRAINT UQ_CatalogoConceptos_Codigo UNIQUE (Codigo),
    CONSTRAINT CK_Concepto_Tipo CHECK (TipoConcepto IN ('SERVICIO', 'REPUESTO')),
    CONSTRAINT CK_Concepto_Precio CHECK (PrecioBase >= 0)
);
GO

CREATE TABLE dbo.DetalleOrdenServicio (
    DetalleId           INT IDENTITY(1,1) PRIMARY KEY,
    OrdenServicioId     INT NOT NULL,
    ConceptoId          INT NOT NULL,
    UsuarioRealizoId    INT NOT NULL,
    Cantidad            DECIMAL(8,2) NOT NULL CONSTRAINT DF_DetalleOS_Cantidad DEFAULT 1,
    PrecioUnitario      DECIMAL(10,2) NOT NULL,
    Descuento           DECIMAL(10,2) NOT NULL CONSTRAINT DF_DetalleOS_Descuento DEFAULT 0,
    NotaDetalle         VARCHAR(200) NULL,
    FechaRegistro       DATETIME2(0) NOT NULL CONSTRAINT DF_DetalleOS_FechaRegistro DEFAULT SYSDATETIME(),

    CONSTRAINT FK_DetalleOS_Orden FOREIGN KEY (OrdenServicioId) REFERENCES dbo.OrdenesServicio(OrdenServicioId),
    CONSTRAINT FK_DetalleOS_Concepto FOREIGN KEY (ConceptoId) REFERENCES dbo.CatalogoConceptosServicio(ConceptoId),
    CONSTRAINT FK_DetalleOS_Usuario FOREIGN KEY (UsuarioRealizoId) REFERENCES dbo.Usuarios(UsuarioId),
    CONSTRAINT CK_DetalleOS_Cantidad CHECK (Cantidad > 0),
    CONSTRAINT CK_DetalleOS_Precio CHECK (PrecioUnitario >= 0),
    CONSTRAINT CK_DetalleOS_Descuento CHECK (Descuento >= 0),
    CONSTRAINT CK_DetalleOS_DescuentoValido CHECK (Descuento <= (Cantidad * PrecioUnitario))
);
GO

CREATE INDEX IX_DetalleOrdenServicio_OrdenServicioId
    ON dbo.DetalleOrdenServicio(OrdenServicioId);
GO

-- ============================================================================
-- 6. VISTA DE RESUMEN CON TRAZABILIDAD DE TÉCNICO Y TOTALES (SOLES PEN / IGV 18%)
-- ============================================================================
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
