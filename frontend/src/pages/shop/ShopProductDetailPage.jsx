import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, ArrowRight, CheckCircle2, XCircle } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { formatCurrency, formatNumber } from '../../utils/format';
import ShopProductVisual from '../../components/ShopProductVisual';

export default function ShopProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addItem } = useCart();
  const toast = useToast();

  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    setQuantity(1);
    api
      .get(`/store/products/${id}`)
      .then((res) => {
        setProduct(res.data.data.product);
        setRelated(res.data.data.relatedProducts || []);
      })
      .catch((err) => {
        toast.error(getErrorMessage(err, 'Không tìm thấy sản phẩm'));
        navigate('/shop', { replace: true });
      })
      .finally(() => setLoading(false));
  }, [id, navigate, toast]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-[#E9E7DF] bg-white py-20 text-center text-sm text-[#7A8A80]">
        Đang tải thông tin sản phẩm...
      </div>
    );
  }

  if (!product) return null;

  const outOfStock = product.stockQuantity <= 0;

  const handleAddToCart = () => {
    const { added, maxReached } = addItem(product, quantity);
    if (maxReached) {
      toast.error(`Số lượng trong giỏ vượt tồn kho hiện tại (${product.stockQuantity} ${product.unit})`);
    } else if (added) {
      toast.success(`Đã thêm ${quantity} ${product.unit} "${product.name}" vào giỏ hàng`);
    }
  };

  return (
    <div className="space-y-8">
      {/* Breadcrumb */}
      <nav className="flex flex-wrap items-center gap-1.5 text-xs text-[#6E7D74]">
        <Link to="/shop" className="hover:text-[#173B28]">
          Cửa hàng
        </Link>
        <span>/</span>
        <span>{product.category?.name}</span>
        <span>/</span>
        <span className="font-medium text-[#17231C]">{product.name}</span>
      </nav>

      {/* 2-column Product Detail */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Editorial Visual + Suggested Pairings */}
        <div className="space-y-4 lg:col-span-6">
          <ShopProductVisual product={product} size="detail" />

          {related.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E7D74]">
                Gợi ý mua kèm
              </p>
              <div className="space-y-2">
                {related.map((item) => (
                  <Link
                    key={item.id}
                    to={`/shop/products/${item.id}`}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#E9E7DF] bg-white p-3 transition-colors hover:border-[#C5D5C8]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <ShopProductVisual product={item} size="thumb" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#17231C]">{item.name}</p>
                        <p className="text-xs text-[#7A8A80]">{item.category?.name}</p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 text-sm font-bold text-[#173B28] tabular-nums">
                      <span>{formatCurrency(item.salePrice)}</span>
                      <ArrowRight className="h-4 w-4 text-[#7A8A80]" />
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Info, Add to Cart & Spec Table */}
        <div className="space-y-6 lg:col-span-6">
          <div>
            <span className="inline-flex rounded-full bg-[#E5EFE6] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#173B28]">
              {product.category?.name}
            </span>
            <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#17231C]">
              {product.name}
            </h1>
            <p className="mt-2 text-2xl font-bold text-[#173B28] tabular-nums">
              {formatCurrency(product.salePrice)}
              <span className="ml-1 text-sm font-normal text-[#7A8A80]">/ {product.unit}</span>
            </p>
            <p className="mt-3 text-sm leading-relaxed text-[#58675E]">
              Sản phẩm chính hãng được kiểm soát tồn kho trực tiếp tại TIỆM NHỎ. Đóng gói gọn gàng,
              giao hàng nhanh trong ngày và thanh toán linh hoạt khi nhận hàng (COD).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {outOfStock ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700">
                <XCircle className="h-3.5 w-3.5" />
                Tạm hết hàng
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E5EFE6] px-3 py-1 text-xs font-semibold text-[#173B28]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Còn hàng ({formatNumber(product.stockQuantity)} {product.unit})
              </span>
            )}
            <span className="font-mono text-xs text-[#7A8A80]">SKU: {product.sku}</span>
          </div>

          {/* Quantity + Add to Cart Row */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center rounded-xl border border-[#DFDDD4] bg-white">
              <button
                type="button"
                disabled={outOfStock || quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="px-3 py-2.5 text-[#17231C] hover:bg-[#F5F4F0] disabled:opacity-40"
              >
                <Minus className="h-4 w-4" />
              </button>
              <input
                type="number"
                min="1"
                max={Math.max(1, product.stockQuantity)}
                value={quantity}
                disabled={outOfStock}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  if (Number.isNaN(val) || val < 1) setQuantity(1);
                  else setQuantity(Math.min(val, Math.max(1, product.stockQuantity)));
                }}
                className="w-14 border-x border-[#EFECE4] py-2 text-center text-sm font-semibold tabular-nums focus:outline-none"
              />
              <button
                type="button"
                disabled={outOfStock || quantity >= product.stockQuantity}
                onClick={() => setQuantity((q) => Math.min(product.stockQuantity, q + 1))}
                className="px-3 py-2.5 text-[#17231C] hover:bg-[#F5F4F0] disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={outOfStock}
              onClick={handleAddToCart}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#173B28] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#112D1E] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ShoppingBag className="h-4 w-4" />
              {outOfStock ? 'Sản phẩm tạm hết hàng' : 'Thêm vào giỏ hàng'}
            </button>
          </div>

          {/* Specification Box */}
          <div className="divide-y divide-[#EFECE4] rounded-2xl border border-[#E9E7DF] bg-white text-sm">
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-[#6E7D74]">Mã sản phẩm (SKU)</span>
              <span className="font-mono font-semibold text-[#17231C]">{product.sku}</span>
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-[#6E7D74]">Danh mục</span>
              <span className="font-medium text-[#17231C]">{product.category?.name}</span>
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-[#6E7D74]">Đơn vị tính</span>
              <span className="font-medium text-[#17231C]">{product.unit}</span>
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-[#6E7D74]">Tình trạng kho</span>
              <span className="font-medium text-[#173B28]">
                {outOfStock
                  ? 'Hết hàng'
                  : `Sẵn sàng giao (${formatNumber(product.stockQuantity)} ${product.unit})`}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
