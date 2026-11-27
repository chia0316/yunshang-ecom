"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Pagination } from "@/components/ui/pagination";
import { apiFetch } from "@/lib/api";
import type { Product } from "@/lib/types";

const PAGE_SIZE = 10;

interface ProductPickerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialSelectedIds: number[];
  onDone: (ids: number[], selectedProducts: Product[]) => void;
}

// A full browse-and-search modal rather than a search-box-with-chips —
// reuses the exact Products-page search/pagination shape (same endpoint,
// same Pagination component) so admin is picking from a table they already
// know, instead of a cramped autocomplete that gets unwieldy on a large
// catalog.
export function ProductPickerDialog({
  open,
  onOpenChange,
  initialSelectedIds,
  onDone,
}: ProductPickerDialogProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  // Carries the full Product objects for every id ever selected across
  // pages/searches, so onDone can hand back names/prices for the chip row
  // without a second fetch — not just whatever's on the current page.
  const [selectedProducts, setSelectedProducts] = useState<Map<number, Product>>(new Map());

  useEffect(() => {
    if (open) {
      setSelectedIds(new Set(initialSelectedIds));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const loadProducts = useCallback(async (searchText: string, targetPage: number) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page_size: String(PAGE_SIZE),
        page: String(targetPage),
      });
      if (searchText) params.set("searchText", searchText);
      const res = await apiFetch<{ data: Product[]; total: number; total_pages: number }>(
        `/api/products?${params.toString()}`
      );
      setProducts(res.data);
      setTotal(res.total);
      setTotalPages(res.total_pages);
      setSelectedProducts((prev) => {
        const next = new Map(prev);
        res.data.forEach((p) => next.set(p.id, p));
        return next;
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load products");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) loadProducts(search, page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, page]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    loadProducts(search, 1);
  };

  const toggle = (product: Product) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(product.id)) next.delete(product.id);
      else next.add(product.id);
      return next;
    });
    setSelectedProducts((prev) => new Map(prev).set(product.id, product));
  };

  const handleDone = () => {
    const ids = Array.from(selectedIds);
    const resolved = ids.map((id) => selectedProducts.get(id)).filter((p): p is Product => Boolean(p));
    onDone(ids, resolved);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Select products ({selectedIds.size} selected)</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSearch} className="flex gap-2">
          <Input
            placeholder="Search by name or SKU…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Button type="submit" variant="outline">
            Search
          </Button>
        </form>

        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10" />
                <TableHead>Product</TableHead>
                <TableHead>SKU</TableHead>
                <TableHead className="text-right">Price</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-muted-foreground">
                    Loading...
                  </TableCell>
                </TableRow>
              ) : products.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-muted-foreground">
                    No products found.
                  </TableCell>
                </TableRow>
              ) : (
                products.map((product) => (
                  <TableRow
                    key={product.id}
                    className="cursor-pointer"
                    onClick={() => toggle(product)}
                  >
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        checked={selectedIds.has(product.id)}
                        onCheckedChange={() => toggle(product)}
                      />
                    </TableCell>
                    <TableCell className="font-medium">{product.name}</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {product.sku}
                    </TableCell>
                    <TableCell className="text-right">${Number(product.price).toFixed(2)}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        <Pagination page={page} totalPages={totalPages} total={total} pageSize={PAGE_SIZE} onPageChange={setPage} />

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleDone}>Done ({selectedIds.size} selected)</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
