import pymysql

# PyMySQL actúa como mysqlclient (Django exige versión >= 2.2.1)
pymysql.version_info = (2, 2, 1, "final", 0)
pymysql.install_as_MySQLdb()
