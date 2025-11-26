namespace ShowroomCar.Application.Dtos
{
    public class VehicleDto
    {
        public long VehicleId { get; set; }
        public int ModelId { get; set; }
        public string Vin { get; set; } = string.Empty;
        public string EngineNo { get; set; } = string.Empty;
        public string Color { get; set; } = string.Empty;
        public int Year { get; set; }
        public int? Mileage { get; set; }
        public string Status { get; set; } = string.Empty;
        public string? ModelName { get; set; }
        public bool IsFeatured { get; set; }
        public List<VehicleImageDto>? VehicleImages { get; set; }
        // Additional fields for public listing
        public string? BrandName { get; set; }
        public string? BodyType { get; set; }
        public string? FuelType { get; set; }
        public string? Transmission { get; set; }
        public decimal? BasePrice { get; set; }
        public string? Description { get; set; }
    }

    public class VehicleImageDto
    {
        public long ImageId { get; set; }
        public string Url { get; set; } = string.Empty;
        public string? Kind { get; set; }
        public int? SortOrder { get; set; }
    }
}
