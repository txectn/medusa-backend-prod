import {
  Badge,
  Button,
  Container,
  Drawer,
  Heading,
  Input,
  Label,
  Prompt,
  Table,
  Text,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useMemo, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { sdk } from "../../../lib/sdk"

type LinkedProduct = {
  id: string
  title: string
  status: string
  thumbnail?: string | null
}

type BrandDetail = {
  id: string
  name: string
  products?: LinkedProduct[]
}

const ProductThumbnail = ({
  src,
  alt,
  size = "md",
}: {
  src?: string | null
  alt: string
  size?: "sm" | "md"
}) => {
  const dimensions = size === "sm" ? "h-8 w-8" : "h-10 w-10"

  if (src) {
    return (
      <img
        src={src}
        alt={alt}
        className={`${dimensions} shrink-0 rounded-md border object-cover`}
        loading="lazy"
      />
    )
  }

  return (
    <div
      className={`${dimensions} bg-ui-bg-subtle text-ui-fg-muted flex shrink-0 items-center justify-center rounded-md border text-[10px] font-medium`}
      aria-hidden="true"
    >
      N/A
    </div>
  )
}

const BrandDetailPage = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [editOpen, setEditOpen] = useState(false)
  const [nameInput, setNameInput] = useState("")

  // Add-products drawer state
  const [addOpen, setAddOpen] = useState(false)
  const [search, setSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [removingId, setRemovingId] = useState<string | null>(null)

  const { data, isLoading } = useQuery<{ brand: BrandDetail }>({
    queryFn: () =>
      sdk.client.fetch(
        `/admin/brands/${id}?fields=id,name,products.id,products.title,products.status,products.thumbnail`
      ),
    queryKey: ["brand", id],
    enabled: Boolean(id),
  })

  const brand = data?.brand

  useEffect(() => {
    if (!addOpen) return
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim())
    }, 200)
    return () => clearTimeout(timer)
  }, [addOpen, search])

  const { data: catalogData, isLoading: loadingCatalog } = useQuery<{
    products: LinkedProduct[]
  }>({
    queryFn: () => {
      const params = new URLSearchParams({
        limit: "50",
        fields: "id,title,status,thumbnail",
      })
      if (debouncedSearch) params.set("q", debouncedSearch)
      return sdk.client.fetch(`/admin/products?${params.toString()}`)
    },
    queryKey: ["admin-products-picker", debouncedSearch],
    enabled: addOpen,
  })

  const linkedIds = useMemo(
    () => new Set((brand?.products ?? []).map((p) => p.id)),
    [brand?.products]
  )

  const toggleSelect = (productId: string) => {
    setSelectedIds((prev) =>
      prev.includes(productId)
        ? prev.filter((item) => item !== productId)
        : [...prev, productId]
    )
  }

  const { mutate: updateBrand, isPending: isUpdating } = useMutation({
    mutationFn: (name: string) =>
      sdk.client.fetch(`/admin/brands/${id}`, {
        method: "POST",
        body: { name },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["brand", id] })
      queryClient.invalidateQueries({ queryKey: ["brands"] })
      toast.success("Brand updated")
      setEditOpen(false)
    },
    onError: (err: Error) => {
      toast.error(err?.message || "Failed to update brand")
    },
  })

  const { mutate: deleteBrand, isPending: isDeleting } = useMutation({
    mutationFn: () =>
      sdk.client.fetch(`/admin/brands/${id}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["brands"] })
      toast.success("Brand deleted")
      navigate("/brands")
    },
    onError: (err: Error) => {
      toast.error(err?.message || "Failed to delete brand")
    },
  })

  const { mutate: attachProducts, isPending: isAttaching } = useMutation({
    mutationFn: async (productIds: string[]) => {
      await Promise.all(
        productIds.map((productId) =>
          sdk.client.fetch(`/admin/products/${productId}/brand`, {
            method: "POST",
            body: { brand_id: id },
          })
        )
      )
    },
    onSuccess: (_, productIds) => {
      queryClient.invalidateQueries({ queryKey: ["brand", id] })
      toast.success(`Added ${productIds.length} product(s) to ${brand?.name}`)
      setSelectedIds([])
      setAddOpen(false)
    },
    onError: (err: Error) => {
      toast.error(err?.message || "Failed to attach products")
    },
  })

  const { mutate: unlinkProduct } = useMutation({
    mutationFn: async (productId: string) => {
      setRemovingId(productId)
      return sdk.client.fetch(`/admin/brands/${id}/products/${productId}`, {
        method: "DELETE",
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["brand", id] })
      toast.success("Product unlinked from brand")
    },
    onError: (err: Error) => {
      toast.error(err?.message || "Failed to unlink product")
    },
    onSettled: () => {
      setRemovingId(null)
    },
  })

  if (isLoading) {
    return (
      <Container className="p-6">
        <Text size="small" className="text-ui-fg-subtle">
          Loading brand...
        </Text>
      </Container>
    )
  }

  if (!brand) {
    return (
      <Container className="p-6">
        <Text size="small" className="text-ui-fg-subtle">
          Brand not found.
        </Text>
      </Container>
    )
  }

  const handleOpenEdit = (isOpen: boolean) => {
    setEditOpen(isOpen)
    if (isOpen) {
      setNameInput(brand.name)
    }
  }

  const handleOpenAdd = (isOpen: boolean) => {
    setAddOpen(isOpen)
    if (isOpen) {
      setSelectedIds([])
      setSearch("")
      setDebouncedSearch("")
    }
  }

  const catalogProducts = catalogData?.products ?? []

  return (
    <div className="flex flex-col gap-y-4">
      <Container className="divide-y p-0">
        <div className="flex items-center justify-between px-6 py-4">
          <div className="flex flex-col gap-y-1">
            <Heading level="h1">{brand.name}</Heading>
            <Text size="xsmall" className="text-ui-fg-subtle">
              {brand.id}
            </Text>
          </div>

          <div className="flex items-center gap-x-2">
            <Drawer open={editOpen} onOpenChange={handleOpenEdit}>
              <Drawer.Trigger asChild>
                <Button size="small" variant="secondary">
                  Edit
                </Button>
              </Drawer.Trigger>

              <Drawer.Content>
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    const trimmed = nameInput.trim()
                    if (!trimmed) return
                    updateBrand(trimmed)
                  }}
                  className="flex h-full flex-col"
                >
                  <Drawer.Header>
                    <Drawer.Title>Edit Brand</Drawer.Title>
                  </Drawer.Header>

                  <Drawer.Body className="p-4">
                    <div className="flex flex-col gap-y-2">
                      <Label htmlFor="edit-brand-name">Name</Label>
                      <Input
                        id="edit-brand-name"
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                        required
                      />
                    </div>
                  </Drawer.Body>

                  <Drawer.Footer>
                    <Drawer.Close asChild>
                      <Button
                        variant="secondary"
                        type="button"
                        disabled={isUpdating}
                      >
                        Cancel
                      </Button>
                    </Drawer.Close>
                    <Button type="submit" isLoading={isUpdating}>
                      Save
                    </Button>
                  </Drawer.Footer>
                </form>
              </Drawer.Content>
            </Drawer>

            <Prompt>
              <Prompt.Trigger asChild>
                <Button size="small" variant="danger">
                  Delete
                </Button>
              </Prompt.Trigger>
              <Prompt.Content>
                <Prompt.Header>
                  <Prompt.Title>Delete brand?</Prompt.Title>
                  <Prompt.Description>
                    This will remove &ldquo;{brand.name}&rdquo;. You can
                    reassign products later if needed.
                  </Prompt.Description>
                </Prompt.Header>
                <Prompt.Footer>
                  <Prompt.Cancel>Cancel</Prompt.Cancel>
                  <Prompt.Action
                    disabled={isDeleting}
                    onClick={() => deleteBrand()}
                  >
                    Delete
                  </Prompt.Action>
                </Prompt.Footer>
              </Prompt.Content>
            </Prompt>
          </div>
        </div>
      </Container>

      <Container className="divide-y p-0">
        <div className="flex items-center justify-between px-6 py-4">
          <Heading level="h2">
            Products ({brand.products?.length ?? 0})
          </Heading>

          <Drawer open={addOpen} onOpenChange={handleOpenAdd}>
            <Drawer.Trigger asChild>
              <Button size="small" variant="secondary">
                Add products
              </Button>
            </Drawer.Trigger>

            <Drawer.Content>
              <Drawer.Header>
                <Drawer.Title>Add products to {brand.name}</Drawer.Title>
              </Drawer.Header>

              <Drawer.Body className="flex flex-col gap-y-4 overflow-y-auto p-4">
                <Input
                  placeholder="Search products..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />

                {loadingCatalog ? (
                  <Text size="small" className="text-ui-fg-subtle">
                    Loading products...
                  </Text>
                ) : catalogProducts.length === 0 ? (
                  <Text size="small" className="text-ui-fg-subtle">
                    No products found.
                  </Text>
                ) : (
                  <div className="flex flex-col gap-y-2">
                    {catalogProducts.map((product) => {
                      const alreadyLinked = linkedIds.has(product.id)
                      const checked = selectedIds.includes(product.id)
                      return (
                        <label
                          key={product.id}
                          className="flex cursor-pointer items-center justify-between rounded-md border p-3"
                        >
                          <div className="flex items-center gap-x-3">
                            <input
                              type="checkbox"
                              disabled={alreadyLinked}
                              checked={alreadyLinked || checked}
                              onChange={() => toggleSelect(product.id)}
                            />
                            <ProductThumbnail
                              src={product.thumbnail}
                              alt={product.title}
                              size="sm"
                            />
                            <div>
                              <Text weight="plus">{product.title}</Text>
                              <Text size="xsmall" className="text-ui-fg-subtle">
                                {product.id}
                              </Text>
                            </div>
                          </div>
                          {alreadyLinked ? (
                            <Badge size="2xsmall" color="green">
                              Linked
                            </Badge>
                          ) : (
                            <Badge size="2xsmall">{product.status}</Badge>
                          )}
                        </label>
                      )
                    })}
                  </div>
                )}
              </Drawer.Body>

              <Drawer.Footer>
                <Drawer.Close asChild>
                  <Button
                    variant="secondary"
                    type="button"
                    disabled={isAttaching}
                  >
                    Cancel
                  </Button>
                </Drawer.Close>
                <Button
                  type="button"
                  isLoading={isAttaching}
                  disabled={selectedIds.length === 0}
                  onClick={() => attachProducts(selectedIds)}
                >
                  Add selected ({selectedIds.length})
                </Button>
              </Drawer.Footer>
            </Drawer.Content>
          </Drawer>
        </div>

        {brand.products && brand.products.length > 0 ? (
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell>Product</Table.HeaderCell>
                <Table.HeaderCell>Status</Table.HeaderCell>
                <Table.HeaderCell className="text-right">
                  Action
                </Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {brand.products.map((product) => (
                <Table.Row
                  key={product.id}
                  className="cursor-pointer"
                  onClick={() => navigate(`/products/${product.id}`)}
                >
                  <Table.Cell>
                    <div className="flex items-center gap-x-3">
                      <ProductThumbnail
                        src={product.thumbnail}
                        alt={product.title}
                        size="md"
                      />
                      <Text weight="plus">{product.title}</Text>
                    </div>
                  </Table.Cell>
                  <Table.Cell>
                    <Badge size="small">{product.status}</Badge>
                  </Table.Cell>
                  <Table.Cell
                    className="text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Button
                      size="small"
                      variant="danger"
                      isLoading={removingId === product.id}
                      onClick={() => unlinkProduct(product.id)}
                    >
                      Remove
                    </Button>
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        ) : (
          <div className="px-6 py-6">
            <Text size="small" className="text-ui-fg-subtle">
              No products are linked to this brand yet.
            </Text>
          </div>
        )}
      </Container>
    </div>
  )
}

export default BrandDetailPage