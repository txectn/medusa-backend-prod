import { AbstractFileProviderService, MedusaError } from "@medusajs/framework/utils"
import type {
  FileTypes,
  Logger,
} from "@medusajs/framework/types"
import { v2 as cloudinary } from "cloudinary"

type CloudinaryProviderOptions = {
  cloud_name: string
  api_key: string
  api_secret: string
  folder?: string
}

type InjectedDependencies = {
  logger: Logger
}

export class CloudinaryFileProviderService extends AbstractFileProviderService {
  static identifier = "cloudinary"

  protected logger_: Logger
  protected options_: CloudinaryProviderOptions

  constructor({ logger }: InjectedDependencies, options: CloudinaryProviderOptions) {
    super()
    this.logger_ = logger
    this.options_ = {
      folder: "medusa",
      ...options,
    }

    cloudinary.config({
      cloud_name: this.options_.cloud_name,
      api_key: this.options_.api_key,
      api_secret: this.options_.api_secret,
      secure: true,
    })
  }

  async upload(
    file: FileTypes.ProviderUploadFileDTO
  ): Promise<FileTypes.ProviderFileResultDTO> {
    const baseFolder = this.options_.folder || "medusa"

    const uploaded = await new Promise<{
      secure_url: string
      public_id: string
    }>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: baseFolder,
          resource_type: "auto",
          use_filename: true,
          unique_filename: true,
        },
        (error, result) => {
          if (error || !result) {
            reject(
              new MedusaError(
                MedusaError.Types.UNEXPECTED_STATE,
                error?.message || "Cloudinary upload failed"
              )
            )
            return
          }
          resolve({
            secure_url: result.secure_url,
            public_id: result.public_id,
          })
        }
      )

      const buffer = Buffer.isBuffer(file.content)
        ? file.content
        : Buffer.from(file.content, "binary")
      stream.end(buffer)
    })

    return {
      url: uploaded.secure_url,
      key: uploaded.public_id,
    }
  }

  async delete(
    file: FileTypes.ProviderDeleteFileDTO
  ): Promise<void> {
    if (!file.fileKey) {
      return
    }
    await cloudinary.uploader.destroy(file.fileKey, {
      resource_type: "image",
      invalidate: true,
    })
  }

  async getPresignedDownloadUrl(
    fileData: FileTypes.ProviderGetFileDTO
  ): Promise<string> {
    return cloudinary.url(fileData.fileKey, {
      secure: true,
    })
  }
}