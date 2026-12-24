import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import SSLCommerzProviderService from "./service"

export default ModuleProvider(Modules.PAYMENT, {
  services: [SSLCommerzProviderService],
})