module.exports = function override(config, env) {
  // Disable source maps in production
  if (env === 'production') {
    config.devtool = false;
  }
  
  // Fix html-webpack-plugin localStorage issue
  config.plugins = config.plugins.map(plugin => {
    if (plugin.constructor.name === 'HtmlWebpackPlugin') {
      return new plugin.constructor({
        ...plugin.userOptions,
        inject: true,
        scriptLoading: 'defer'
      });
    }
    return plugin;
  });
  
  return config;
};
