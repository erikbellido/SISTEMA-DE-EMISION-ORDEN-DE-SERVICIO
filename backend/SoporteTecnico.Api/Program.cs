using System.Security.Claims;
using System.Text;
using FluentValidation;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using SoporteTecnico.Api.Features.OrdenesServicio;
using SoporteTecnico.Api.Infrastructure.Persistence;
using SoporteTecnico.Api.Infrastructure.Security;
using SoporteTecnico.Api.Infrastructure.Services;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddOpenApi();
builder.Services.AddProblemDetails();

// EF Core 10 + SQL Server con resiliencia de reintentos
builder.Services.AddDbContext<SoporteTecnicoDbContext>(options =>
{
    var connectionString = builder.Configuration.GetConnectionString("SoporteTecnicoDb")
        ?? throw new InvalidOperationException("Falta configurar ConnectionStrings:SoporteTecnicoDb.");

    options.UseSqlServer(connectionString, sql =>
    {
        sql.EnableRetryOnFailure(maxRetryCount: 3, maxRetryDelay: TimeSpan.FromSeconds(5), errorNumbersToAdd: null);
    });
});

// Configuración y HttpClient tipado para API RENIEC / SUNAT
builder.Services.Configure<DocumentoIdentidadOptions>(
    builder.Configuration.GetSection(DocumentoIdentidadOptions.SectionName));

builder.Services.AddHttpClient<IDocumentoIdentidadService, DocumentoIdentidadService>((sp, client) =>
{
    var opts = sp.GetRequiredService<IOptions<DocumentoIdentidadOptions>>().Value;
    client.BaseAddress = new Uri(opts.BaseUrl.EndsWith('/') ? opts.BaseUrl : $"{opts.BaseUrl}/");
    client.Timeout = TimeSpan.FromSeconds(opts.TimeoutSeconds);
    client.DefaultRequestHeaders.Accept.ParseAdd("application/json");
});

// Validadores y servicios de aplicación
builder.Services.AddValidatorsFromAssemblyContaining<CrearOrdenServicioValidator>();
builder.Services.AddScoped<IOrdenServicioService, OrdenServicioService>();

// Seguridad: hash de contraseñas y tokens JWT
builder.Services.Configure<JwtOptions>(builder.Configuration.GetSection(JwtOptions.SectionName));
builder.Services.AddSingleton<PasswordHasher>();
builder.Services.AddSingleton<IJwtTokenService, JwtTokenService>();

var jwtOptions = builder.Configuration.GetSection(JwtOptions.SectionName).Get<JwtOptions>()
    ?? throw new InvalidOperationException("Falta configurar la sección Jwt.");

if (string.IsNullOrWhiteSpace(jwtOptions.Key) || jwtOptions.Key.Length < 32)
{
    throw new InvalidOperationException("Jwt:Key debe tener al menos 32 caracteres.");
}

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = jwtOptions.Issuer,
            ValidAudience = jwtOptions.Audience,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtOptions.Key)),
            ClockSkew = TimeSpan.FromMinutes(2),
            NameClaimType = ClaimTypes.Name,
            RoleClaimType = ClaimTypes.Role
        };
    });

builder.Services.AddAuthorization();

builder.Services.AddCors(options =>
{
    options.AddPolicy("FrontendDev", policy =>
        policy.WithOrigins("http://localhost:5173")
            .AllowAnyHeader()
            .AllowAnyMethod());
});

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseExceptionHandler();
app.UseCors("FrontendDev");
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

app.Run();
