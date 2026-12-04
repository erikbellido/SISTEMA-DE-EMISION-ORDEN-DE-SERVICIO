namespace SoporteTecnico.Api.Infrastructure.Security;

public sealed class JwtOptions
{
    public const string SectionName = "Jwt";

    public string Issuer { get; set; } = "SoporteTecnico.Api";
    public string Audience { get; set; } = "SoporteTecnico.Web";
    public string Key { get; set; } = string.Empty;
    public int ExpiraMinutos { get; set; } = 480;
}
