import { defineRouteConfig } from "@medusajs/admin-sdk"
import {
  Button,
  Container,
  DataTable,
  DataTablePaginationState,
  Drawer,
  Heading,
  Input,
  Label,
  createDataTableColumnHelper,
  toast,
  useDataTable,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { sdk } from "../../lib/sdk"

type Brand = {
  id: string
  name: string
  products?: { id: string }[]
}

type BrandsResponse = {
  brands: Brand[]
  count: number
  limit: number
  offset: number
}

const columnHelper = createDataTableColumnHelper<Brand>()

const columns = [
  columnHelper.accessor("name", {
    header: "Name",
  }),
  columnHelper.accessor("id", {
    header: "ID",
  }),
  columnHelper.display({
    id: "products_count",
    header: "Products",
    cell: ({ row }) => row.original.products?.length ?? 0,
  }),
]

const BrandsPage = () => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const limit = 15
  const [pagination, setPagination] = useState<DataTablePaginationState>({
    pageSize: limit,
    pageIndex: 0,
  })
  const [open, setOpen] = useState(false)
  const [newName, setNewName] = useState("")

  const offset = useMemo(() => pagination.pageIndex * limit, [pagination])

  const { data, isLoading } = useQuery<BrandsResponse>({
    queryFn: () =>
      sdk.client.fetch(`/admin/brands`, {
        query: { limit, offset },
      }),
    queryKey: [["brands", limit, offset]],
  })

  const { mutate: createBrand, isPending } = useMutation({
    mutationFn: (name: string) =>
      sdk.client.fetch(`/admin/brands`, {
        method: "POST",
        body: { name },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [["brands"]] })
      toast.success("Brand created")
      setNewName("")
      setOpen(false)
    },
    onError: (err) => {
      toast.error(err?.message || "Failed to create brand")
    },
  })

  const table = useDataTable({
    columns,
    data: data?.brands || [],
    getRowId: (row) => row.id,
    rowCount: data?.count || 0,
    isLoading,
    pagination: {
      state: pagination,
      onPaginationChange: setPagination,
    },
    onRowClick: (_event, row) => {
      navigate(`/brands/${row.id}`)
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = newName.trim()
    if (!trimmed) return
    createBrand(trimmed)
  }

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <Heading level="h2">Brands</Heading>

        <Drawer open={open} onOpenChange={setOpen}>
          <Drawer.Trigger asChild>
            <Button size="small" variant="secondary">
              Create
            </Button>
          </Drawer.Trigger>

          <Drawer.Content>
            <form onSubmit={handleSubmit} className="flex h-full flex-col">
              <Drawer.Header>
                <Drawer.Title>Create Brand</Drawer.Title>
              </Drawer.Header>

              <Drawer.Body className="flex flex-col gap-y-4 p-4">
                <div className="flex flex-col gap-y-2">
                  <Label htmlFor="brand-name">Name</Label>
                  <Input
                    id="brand-name"
                    placeholder="e.g. Nike"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    required
                  />
                </div>
              </Drawer.Body>

              <Drawer.Footer>
                <Drawer.Close asChild>
                  <Button variant="secondary" type="button" disabled={isPending}>
                    Cancel
                  </Button>
                </Drawer.Close>
                <Button type="submit" isLoading={isPending}>
                  Create
                </Button>
              </Drawer.Footer>
            </form>
          </Drawer.Content>
        </Drawer>
      </div>

      <DataTable instance={table}>
        <DataTable.Table />
        <DataTable.Pagination />
      </DataTable>
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Brands",
  nested: "/products",
})

export default BrandsPage