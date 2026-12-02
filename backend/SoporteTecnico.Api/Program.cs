using FluentValidation;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using SoporteTecnico.Api.Features.OrdenesServicio;
using SoporteTecnico.Api.Infrastructure.Persistence;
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
app.MapControllers();

app.Run();
