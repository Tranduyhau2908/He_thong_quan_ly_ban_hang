import { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, ArrowRight, Grid2X2, Tag, PackageOpen } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { formatCurrency } from '../../utils/format';
import ShopProductVisual from '../../components/ShopProductVisual';

export default function ShopHomePage() {
  const { addItem } = useCart();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const searchQuery = searchParams.get('search') || '';
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [sortBy, setSortBy] = useState('featured');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/store/categories')
      .then((res) => setCategories(res.data.data || []))
      .catch(() => {});
  }, []);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/store/products', {
        params: {
          search: searchQuery || undefined,
          categoryId: selectedCategory || undefined,
          sortBy: sortBy === 'featured' ? undefined : sortBy,
        },
      });
      setProducts(res.data.data || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể tải danh sách sản phẩm'));
    } finally {
      setLoading(false);
    }
  }, [searchQuery, selectedCategory, sortBy, toast]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleQuickAdd = (e, product) => {
    e.preventDefault();
    e.stopPropagation();
    if (product.stockQuantity <= 0) {
      toast.error(`Sản phẩm "${product.name}" tạm hết hàng`);
      return;
    }
    const { added, maxReached } = addItem(product, 1);
    if (maxReached) {
      toast.error(`Đã đạt tối đa số lượng tồn kho (${product.stockQuantity} ${product.unit})`);
    } else if (added) {
      toast.success(`Đã thêm "${product.name}" vào giỏ hàng`);
    }
  };

  return (
    <div className="space-y-9">
      {/* 01 · Split Editorial Hero Banner */}
      <section className="grid grid-cols-1 overflow-hidden rounded-3xl border border-[#E5E3DB] bg-[#173B28] shadow-xs lg:grid-cols-12">
        <div className="flex flex-col justify-between p-7 text-white sm:p-10 lg:col-span-6">
          <div>
            <span className="inline-flex items-center rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-medium tracking-wider text-[#CFE5D6]">
              01 / ĐỒ THIẾT YẾU
            </span>
            <h1 className="mt-5 text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl">
              Gọn một giỏ,
              <br />
              đủ cả ngày.
            </h1>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#C4D8CB]">
              Từ đồ uống mát lạnh, thực phẩm nhanh đến đồ dùng hằng ngày — chọn nhanh tại TIỆM NHỎ
              và đặt giao tận nơi chỉ trong vài chạm.
            </p>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <a
              href="#san-pham"
              className="inline-flex items-center gap-2 rounded-full bg-[#DFECDF] px-5 py-2.5 text-sm font-semibold text-[#173B28] transition-colors hover:bg-white"
            >
              Khám phá sản phẩm
              <ArrowRight className="h-4 w-4" />
            </a>
            <Link
              to="/shop/orders"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-4 py-2.5 text-sm font-medium text-[#DFECDF] transition-colors hover:bg-white/10"
            >
              Tra cứu đơn hàng
            </Link>
          </div>
        </div>

        <div className="relative min-h-[240px] bg-[#D9E08B] lg:col-span-6">
          <img
            src="/hero-basket.jpg"
            alt="Giỏ đồ dùng thiết yếu TIỆM NHỎ"
            className="h-full w-full object-cover"
          />
        </div>
      </section>

      {/* Category Pills */}
      <section id="danh-muc" className="space-y-3.5">
        <div>
          <p className="text-[11px] font-medium tracking-wider text-[#6D7D73]">DANH MỤC / 01</p>
          <h2 className="mt-0.5 text-xl font-bold tracking-tight text-[#17231C]">
            Mua theo danh mục
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setSelectedCategory('')}
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
              selectedCategory === ''
                ? 'border-[#173B28] bg-[#173B28] text-white'
                : 'border-[#E3E1D9] bg-white text-[#44544B] hover:border-[#173B28]/50'
            }`}
          >
            <Grid2X2 className="h-3.5 w-3.5" />
            Tất cả sản phẩm
          </button>

          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(String(cat.id))}
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-medium transition-colors ${
                String(selectedCategory) === String(cat.id)
                  ? 'border-[#173B28] bg-[#173B28] text-white'
                  : 'border-[#E3E1D9] bg-white text-[#44544B] hover:border-[#173B28]/50'
              }`}
            >
              <Tag className="h-3.5 w-3.5 opacity-75" />
              {cat.name}
            </button>
          ))}
        </div>
      </section>

      {/* Product Grid */}
      <section id="san-pham" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-[#17231C]">
              {searchQuery ? `Kết quả cho "${searchQuery}"` : 'Sản phẩm nổi bật'}
            </h2>
            <p className="mt-0.5 text-xs text-[#6B7A71]">
              {loading ? 'Đang tải...' : `${products.length} sản phẩm`}
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchParams({})}
                  className="ml-2 font-medium text-[#173B28] underline"
                >
                  Xóa tìm kiếm
                </button>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-[#6B7A71]">Sắp xếp:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded-full border border-[#E3E1D9] bg-white px-3.5 py-1.5 text-xs font-medium text-[#17231C] focus:border-[#173B28] focus:outline-none"
            >
              <option value="featured">Nổi bật</option>
              <option value="priceAsc">Giá: Thấp đến cao</option>
              <option value="priceDesc">Giá: Cao đến thấp</option>
              <option value="newest">Mới nhất</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-72 animate-pulse rounded-2xl border border-[#ECEAE2] bg-white p-3"
              />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#DCDAD1] bg-white px-6 py-14 text-center">
            <PackageOpen className="h-10 w-10 text-[#97A69C]" />
            <p className="mt-3 text-sm font-semibold text-[#17231C]">
              Không tìm thấy sản phẩm phù hợp
            </p>
            <p className="mt-1 text-xs text-[#6B7A71]">
              Thử chọn danh mục khác hoặc xóa từ khóa tìm kiếm.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {products.map((product) => {
              const outOfStock = product.stockQuantity <= 0;
              return (
                <Link
                  key={product.id}
                  to={`/shop/products/${product.id}`}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-[#E9E7DF] bg-white p-3 transition-all hover:border-[#C5D5C8] hover:shadow-sm"
                >
                  <div className="relative">
                    <ShopProductVisual product={product} size="card" />
                    {outOfStock && (
                      <span className="absolute left-2.5 top-2.5 rounded-full bg-red-600/90 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                        Hết hàng
                      </span>
                    )}
                  </div>

                  <div className="mt-3 flex flex-1 flex-col justify-between px-1 pb-1">
                    <div>
                      <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-[#7A8A80]">
                        {product.category?.name}
                      </p>
                      <h3 className="mt-1 line-clamp-2 text-sm font-semibold text-[#17231C] group-hover:text-[#173B28]">
                        {product.name}
                      </h3>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 pt-2">
                      <div>
                        <p className="text-base font-bold text-[#17231C] tabular-nums">
                          {formatCurrency(product.salePrice)}
                        </p>
                        <p className="text-[11px] text-[#7D8C82]">
                          {outOfStock ? 'Tạm hết' : `Còn ${product.stockQuantity} ${product.unit}`}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={(e) => handleQuickAdd(e, product)}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#DFECDF] text-[#173B28] transition-colors hover:bg-[#173B28] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                        title="Thêm vào giỏ hàng"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
