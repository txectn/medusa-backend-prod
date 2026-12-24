import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { DetailWidgetProps, AdminProduct } from "@medusajs/framework/types"
import {
  Button,
  clx,
  Container,
  Drawer,
  Heading,
  Input,
  Text,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useMemo, useState } from "react"
import { sdk } from "../lib/sdk"

type Brand = {
  id: string
  name: string
}

type BrandsResponse = {
  brands: Brand[]
  count: number
}

type AdminProductBrand = AdminProduct & {
  brand?: Brand
}

const ProductBrandWidget = ({
  data: product,
}: DetailWidgetProps<AdminProduct>) => {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const [selectedBrandId, setSelectedBrandId] = useState<string | null>(null)

  const { data: queryResult } = useQuery({
    queryFn: () =>
      sdk.admin.product.retrieve(product.id, {
        fields: "+brand.*",
      }),
    queryKey: [["product", product.id]],
  })

  const currentBrand = (queryResult?.product as AdminProductBrand)?.brand

  const { data: brandsData, isLoading: isLoadingBrands } =
    useQuery<BrandsResponse>({
      queryFn: () =>
        sdk.client.fetch(`/admin/brands`, {
          query: {
            limit: 100,
            offset: 0,
          },
        }),
      queryKey: [["brands", "picker"]],
      enabled: open,
    })

  const filteredBrands = useMemo(() => {
    const brands = brandsData?.brands || []
    const q = search.trim().toLowerCase()
    if (!q) return brands
    return brands.filter((b) => b.name.toLowerCase().includes(q))
  }, [brandsData, search])

  const { mutate: saveBrand, isPending } = useMutation({
    mutationFn: (brandId: string | null) =>
      sdk.client.fetch(`/admin/products/${product.id}/brand`, {
        method: "POST",
        body: { brand_id: brandId },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [["product", product.id]] })
      toast.success("Product brand updated")
      setOpen(false)
    },
    onError: (err) => {
      toast.error(err?.message || "Failed to update brand")
    },
  })

  const handleOpenChange = (isOpen: boolean) => {
    setOpen(isOpen)
    if (isOpen) {
      setSelectedBrandId(currentBrand?.id ?? null)
      setSearch("")
    }
  }

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <Heading level="h2">Brand</Heading>

        <Drawer open={open} onOpenChange={handleOpenChange}>
          <Drawer.Trigger asChild>
            <Button size="small" variant="secondary">
              Edit
            </Button>
          </Drawer.Trigger>

          <Drawer.Content>
            <Drawer.Header>
              <Drawer.Title>Edit Product Brand</Drawer.Title>
            </Drawer.Header>

            <Drawer.Body className="flex flex-col gap-y-4 overflow-y-auto p-4">
              <Input
                placeholder="Search brands..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />

              <div className="flex flex-col divide-y rounded-lg border border-ui-border-base">
                <button
                  type="button"
                  onClick={() => setSelectedBrandId(null)}
                  className={clx(
                    "flex items-center justify-between px-3 py-2.5 text-left text-sm transition-colors hover:bg-ui-bg-base-hover",
                    selectedBrandId === null && "bg-ui-bg-highlight"
                  )}
                >
                  <span className="text-ui-fg-subtle">No brand</span>
                  {selectedBrandId === null && (
                    <span className="text-xs font-medium text-ui-fg-interactive">
                      Selected
                    </span>
                  )}
                </button>

                {isLoadingBrands ? (
                  <div className="px-3 py-4 text-sm text-ui-fg-subtle">
                    Loading brands...
                  </div>
                ) : filteredBrands.length === 0 ? (
                  <div className="px-3 py-4 text-sm text-ui-fg-subtle">
                    No matching brands found.
                  </div>
                ) : (
                  filteredBrands.map((brand) => {
                    const isSelected = selectedBrandId === brand.id
                    return (
                      <button
                        key={brand.id}
                        type="button"
                        onClick={() => setSelectedBrandId(brand.id)}
                        className={clx(
                          "flex items-center justify-between px-3 py-2.5 text-left text-sm transition-colors hover:bg-ui-bg-base-hover",
                          isSelected && "bg-ui-bg-highlight"
                        )}
                      >
                        <span className="text-ui-fg-base">{brand.name}</span>
                        {isSelected && (
                          <span className="text-xs font-medium text-ui-fg-interactive">
                            Selected
                          </span>
                        )}
                      </button>
                    )
                  })
                )}
              </div>
            </Drawer.Body>

            <Drawer.Footer>
              <Drawer.Close asChild>
                <Button variant="secondary" disabled={isPending}>
                  Cancel
                </Button>
              </Drawer.Close>
              <Button
                isLoading={isPending}
                onClick={() => saveBrand(selectedBrandId)}
              >
                Save
              </Button>
            </Drawer.Footer>
          </Drawer.Content>
        </Drawer>
      </div>

      <div
        className={clx(
          `text-ui-fg-subtle grid grid-cols-2 items-center px-6 py-4`
        )}
      >
        <Text size="small" weight="plus" leading="compact">
          Name
        </Text>
        <Text
          size="small"
          leading="compact"
          className="whitespace-pre-line text-pretty"
        >
          {currentBrand?.name || "-"}
        </Text>
      </div>
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "product.details",
})

export default ProductBrandWidget