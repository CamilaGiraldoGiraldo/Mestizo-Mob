# Gunicorn lee este archivo solo (está en la carpeta desde donde Render arranca el servidor).
# Subir fotos y modelos 3D a Cloudinary puede tardar más que los 30 s por defecto;
# sin esto, una subida grande se corta con error 502.
timeout = 120
graceful_timeout = 30
