import { registerPlugin } from '@wordpress/plugins';
import * as editor from '@wordpress/editor';
import * as editPost from '@wordpress/edit-post';
import { BlockSenseIcon } from './icon';
import { BlockSenseSidebar } from './Sidebar';

const PluginSidebar = editor.PluginSidebar ?? editPost.PluginSidebar;
const PluginSidebarMoreMenuItem = editor.PluginSidebarMoreMenuItem ?? editPost.PluginSidebarMoreMenuItem;

function BlockSensePlugin() {
  return (
    <>
      <PluginSidebarMoreMenuItem target="blocksense-sidebar" icon={<BlockSenseIcon />}>
        BlockSense
      </PluginSidebarMoreMenuItem>
      <PluginSidebar name="blocksense-sidebar" title="BlockSense" icon={<BlockSenseIcon />}>
        <BlockSenseSidebar />
      </PluginSidebar>
    </>
  );
}

registerPlugin('blocksense', {
  icon: BlockSenseIcon,
  render: BlockSensePlugin,
});
