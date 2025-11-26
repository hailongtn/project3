using System;

namespace ShowroomCar.Infrastructure.Persistence.Entities;

public partial class SupplierModel
{
    public int SupplierModelId { get; set; }

    public int SupplierId { get; set; }

    public int ModelId { get; set; }

    public DateTime? CreatedAt { get; set; }

    public virtual Supplier Supplier { get; set; } = null!;

    public virtual VehicleModel Model { get; set; } = null!;
}

